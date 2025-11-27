import { NextRequest, NextResponse } from 'next/server';
import OSS from 'ali-oss';

// 获取 OSS 客户端（使用环境变量）
const getOSSClient = () => {
  return new OSS({
    region: process.env.OSS_REGION || '',
    accessKeyId: process.env.OSS_ACCESS_KEY_ID || '',
    accessKeySecret: process.env.OSS_ACCESS_KEY_SECRET || '',
    bucket: process.env.OSS_BUCKET || '',
  });
};

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get('content-type') || '';

    if (contentType.includes('multipart/form-data')) {
      // 处理文件上传
      const formData = await request.formData();
      const file = formData.get('file') as File | null;
      const filename = formData.get('filename') as string || 'file';

      if (!file) {
        return NextResponse.json(
          { error: '没有提供文件' },
          { status: 400 }
        );
      }

      const client = getOSSClient();
      const ext = file.name.split('.').pop() || 'bin';
      const path = `ai-video-workflow/${Date.now()}-${filename}.${ext}`;

      const buffer = Buffer.from(await file.arrayBuffer());
      const result = await client.put(path, buffer);

      return NextResponse.json({
        success: true,
        url: result.url,
      });
    } else {
      // 处理 JSON 请求（base64 或 URL）
      const body = await request.json();
      const { data, filename, type } = body;

      if (!data) {
        return NextResponse.json(
          { error: '没有提供数据' },
          { status: 400 }
        );
      }

      // 如果是普通 URL，直接返回
      if (typeof data === 'string' && data.startsWith('http') && !data.startsWith('data:')) {
        return NextResponse.json({
          success: true,
          url: data,
        });
      }

      const client = getOSSClient();
      const path = `ai-video-workflow/${Date.now()}-${filename || 'file'}`;

      if (typeof data === 'string' && data.startsWith('data:')) {
        // Base64 数据
        const base64Data = data.split(',')[1];
        const buffer = Buffer.from(base64Data, 'base64');
        const result = await client.put(path, buffer);

        return NextResponse.json({
          success: true,
          url: result.url,
        });
      }

      return NextResponse.json({
        success: true,
        url: data,
      });
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : '未知错误';
    console.error('OSS upload error:', error);
    return NextResponse.json(
      { error: `上传失败: ${errorMessage}` },
      { status: 500 }
    );
  }
}
