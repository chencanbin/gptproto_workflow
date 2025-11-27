import { NextRequest, NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import OSS from 'ali-oss';

const execAsync = promisify(exec);

// 上传视频到 OSS（使用环境变量）
async function uploadToOSS(filePath: string, filename: string): Promise<string> {
  const client = new OSS({
    region: process.env.OSS_REGION || '',
    accessKeyId: process.env.OSS_ACCESS_KEY_ID || '',
    accessKeySecret: process.env.OSS_ACCESS_KEY_SECRET || '',
    bucket: process.env.OSS_BUCKET || '',
  });
  const ossPath = `ai-video-workflow/merged/${Date.now()}-${filename}`;
  const result = await client.put(ossPath, filePath);
  return result.url;
}

interface MergeRequest {
  videoUrls: string[];
}

// 下载视频到临时文件
async function downloadVideo(url: string, outputPath: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download video: ${response.statusText}`);
  }
  const buffer = await response.arrayBuffer();
  await fs.writeFile(outputPath, Buffer.from(buffer));
}

// 创建 ffmpeg 合并文件列表
async function createFileList(videoPaths: string[], listPath: string): Promise<void> {
  const content = videoPaths.map(p => `file '${p}'`).join('\n');
  await fs.writeFile(listPath, content);
}

export async function POST(request: NextRequest) {
  const tempDir = path.join(os.tmpdir(), `video-merge-${Date.now()}`);

  try {
    const body: MergeRequest = await request.json();
    const { videoUrls } = body;

    if (!videoUrls || videoUrls.length === 0) {
      return NextResponse.json(
        { error: '没有提供视频URL' },
        { status: 400 }
      );
    }

    if (videoUrls.length === 1) {
      return NextResponse.json({
        success: true,
        videoUrl: videoUrls[0],
        message: '只有一个视频，无需合并'
      });
    }

    // 创建临时目录
    await fs.mkdir(tempDir, { recursive: true });

    // 下载所有视频
    const videoPaths: string[] = [];
    for (let i = 0; i < videoUrls.length; i++) {
      const videoPath = path.join(tempDir, `video_${i}.mp4`);
      await downloadVideo(videoUrls[i], videoPath);
      videoPaths.push(videoPath);
    }

    // 创建文件列表
    const listPath = path.join(tempDir, 'videos.txt');
    await createFileList(videoPaths, listPath);

    // 输出文件路径
    const outputPath = path.join(tempDir, 'merged.mp4');

    // 使用 ffmpeg 合并视频
    // 使用 concat demuxer 方式，适合相同编码的视频
    const ffmpegCmd = `ffmpeg -f concat -safe 0 -i "${listPath}" -c copy "${outputPath}" -y`;

    try {
      await execAsync(ffmpegCmd);
    } catch {
      // 如果 concat 失败，尝试使用 filter_complex 方式重新编码
      const inputArgs = videoPaths.map((p, i) => `-i "${p}"`).join(' ');
      const filterInputs = videoPaths.map((_, i) => `[${i}:v][${i}:a]`).join('');
      const ffmpegCmdAlt = `ffmpeg ${inputArgs} -filter_complex "${filterInputs}concat=n=${videoPaths.length}:v=1:a=1[outv][outa]" -map "[outv]" -map "[outa]" "${outputPath}" -y`;

      try {
        await execAsync(ffmpegCmdAlt);
      } catch {
        // 如果还是失败，尝试只合并视频流（无音频）
        const filterInputsVideo = videoPaths.map((_, i) => `[${i}:v]`).join('');
        const ffmpegCmdVideoOnly = `ffmpeg ${inputArgs} -filter_complex "${filterInputsVideo}concat=n=${videoPaths.length}:v=1:a=0[outv]" -map "[outv]" "${outputPath}" -y`;
        await execAsync(ffmpegCmdVideoOnly);
      }
    }

    // 读取合并后的视频并上传到 OSS
    const ossUrl = await uploadToOSS(outputPath, 'merged.mp4');

    // 清理临时文件
    await fs.rm(tempDir, { recursive: true, force: true });

    return NextResponse.json({
      success: true,
      videoUrl: ossUrl,
      message: `成功合并 ${videoUrls.length} 个视频`
    });

  } catch (error) {
    // 清理临时文件
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch {
      // 忽略清理错误
    }

    const errorMessage = error instanceof Error ? error.message : '未知错误';
    return NextResponse.json(
      { error: `视频合并失败: ${errorMessage}` },
      { status: 500 }
    );
  }
}
