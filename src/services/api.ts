import {
  getApiKey,
  GEMINI_PRO_URL,
  GEMINI_IMAGE_TEXT_TO_IMAGE_URL,
  GEMINI_IMAGE_TO_EDIT_URL,
  VIDEO_RESULT_URL,
  VIDEO_MODELS,
  DEFAULT_VIDEO_MODEL,
  POLL_INTERVAL,
} from '@/constants/workflow';
import type { VideoItem, ScriptResult, CharacterItem, SceneItem, VideoModelId } from '@/types/workflow';

// 获取文件扩展名对应的 MIME 类型
export const getMimeType = (url: string): string => {
  const ext = url.toLowerCase().split('.').pop()?.split('?')[0];
  const mimeTypes: Record<string, string> = {
    mp4: 'video/mp4',
    avi: 'video/x-msvideo',
    mov: 'video/quicktime',
    webm: 'video/webm',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
  };
  return mimeTypes[ext || ''] || 'video/mp4';
};

// 解析脚本结果 - 新版JSON格式
export const parseScriptResult = (text: string): ScriptResult => {
  try {
    // 尝试从文本中提取JSON
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('未找到JSON格式的输出');
    }

    const parsed = JSON.parse(jsonMatch[0]);

    const characters: CharacterItem[] = (parsed.characters || []).map((c: { name: string; description?: string; imagePrompt?: string; RoleimagePrompt?: string }, idx: number) => ({
      id: `char-${idx}`,
      name: c.name || `角色${idx + 1}`,
      description: c.description || '',
      imagePrompt: c.imagePrompt || c.RoleimagePrompt || '',
      status: 'pending' as const,
    }));

    const scenes: SceneItem[] = (parsed.scenes || []).map((s: { id: number; imagePrompt: string; videoPrompt: string }, idx: number) => ({
      id: s.id || idx + 1,
      imagePrompt: s.imagePrompt || '',
      videoPrompt: s.videoPrompt || '',
      imageStatus: 'pending' as const,
      videoStatus: 'pending' as const,
    }));

    return { characters, scenes };
  } catch {
    // 兼容旧格式
    const images: { id: string; prompt: string }[] = [];
    const videos: { id: string; prompt: string }[] = [];

    const imageRegex = /[Ii]mage\s*(\d+)\s*[|｜:：]\s*([^|\n]+)/g;
    let match;
    while ((match = imageRegex.exec(text)) !== null) {
      images.push({ id: `image${match[1]}`, prompt: match[2].trim() });
    }

    const videoRegex = /[Vv]ideo\s*(\d+)\s*[|｜:：]\s*([^|\n]+)/g;
    while ((match = videoRegex.exec(text)) !== null) {
      videos.push({ id: `video${match[1]}`, prompt: match[2].trim() });
    }

    // 转换为新格式
    const scenes: SceneItem[] = images.map((img, idx) => ({
      id: idx + 1,
      imagePrompt: img.prompt,
      videoPrompt: videos[idx]?.prompt || '',
      imageStatus: 'pending' as const,
      videoStatus: 'pending' as const,
    }));

    return { characters: [], scenes };
  }
};

// 格式化时间
export const formatTime = () =>
  new Date().toLocaleTimeString('zh-CN', { hour12: false });

// 生成脚本
export const generateScriptAPI = async (
  videoUrl: string,
  scriptPrompt: string
): Promise<string> => {
  const mimeType = getMimeType(videoUrl);
  const requestBody = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: scriptPrompt },
          { file_data: { mime_type: mimeType, file_uri: videoUrl } },
        ],
      },
    ],
  };

  const response = await fetch(GEMINI_PRO_URL, {
    method: 'POST',
    headers: { Authorization: getApiKey(), 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || `请求失败: ${response.status}`);
  }

  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
};

// 文生图 - gemini-3-pro-image-preview
export const textToImageAPI = async (
  prompt: string,
  aspectRatio: string = '16:9'
): Promise<{ imageUrl: string; taskId?: string }> => {
  const requestBody = {
    prompt,
    size: '1K',
    aspect_ratio: aspectRatio,
    enable_base64_output: false,
    enable_sync_mode: false,
    output_format: 'png',
  };

  const response = await fetch(GEMINI_IMAGE_TEXT_TO_IMAGE_URL, {
    method: 'POST',
    headers: {
      authorization: getApiKey(),
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(requestBody),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || `请求失败: ${response.status}`);
  }

  // 如果是异步模式，返回taskId
  if (data.id || data.data?.id) {
    return { imageUrl: '', taskId: data.id || data.data?.id };
  }

  // 同步模式直接返回图片URL
  const imageUrl = data.data?.image_url || data.image_url || data.output?.image_url || '';
  if (!imageUrl) throw new Error('未能获取到图片');

  return { imageUrl };
};

// 图生图 - gemini-3-pro-image-preview
export const imageToEditAPI = async (
  imageUrls: string[],
  prompt: string,
  aspectRatio: string = '16:9'
): Promise<{ imageUrl: string; taskId?: string }> => {
  const requestBody = {
    image: imageUrls,
    prompt,
    aspect_ratio: aspectRatio,
    n: 1,
    enable_base64_output: false,
    enable_sync_mode: false,
    output_format: 'png',
    size: '1K',
  };

  const response = await fetch(GEMINI_IMAGE_TO_EDIT_URL, {
    method: 'POST',
    headers: {
      authorization: getApiKey(),
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(requestBody),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || `请求失败: ${response.status}`);
  }

  // 如果是异步模式，返回taskId
  if (data.id || data.data?.id) {
    return { imageUrl: '', taskId: data.id || data.data?.id };
  }

  // 同步模式直接返回图片URL
  const imageUrl = data.data?.image_url || data.image_url || data.output?.image_url || '';
  if (!imageUrl) throw new Error('未能获取到图片');

  return { imageUrl };
};

// 轮询图片生成结果
export const pollImageResultAPI = async (
  taskId: string,
  shouldContinue: () => boolean
): Promise<{ imageUrl?: string; error?: string }> => {
  const maxAttempts = 60;
  let attempts = 0;

  while (attempts < maxAttempts && shouldContinue()) {
    try {
      const response = await fetch(`${VIDEO_RESULT_URL}/${taskId}/result`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${getApiKey()}` },
      });

      const data = await response.json();
      const result = data.data || data;
      const status = result.status;

      if (status === 'succeeded' || status === 'completed') {
        const imageUrl = result.output?.image_url || result.image_url || result.outputs?.[0];
        return { imageUrl };
      } else if (status === 'failed' || status === 'error') {
        return { error: result.error || '图片生成失败' };
      }

      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
      attempts++;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
      attempts++;
    }
  }

  return { error: '轮询超时' };
};

// 上传文件到 OSS（通过 API 路由）
export const uploadToOSS = async (
  fileOrUrl: File | string,
  filename: string
): Promise<string> => {
  try {
    if (typeof fileOrUrl === 'string') {
      // 如果是普通 URL，直接返回
      if (fileOrUrl.startsWith('http') && !fileOrUrl.startsWith('data:')) {
        return fileOrUrl;
      }

      // Base64 数据或其他字符串，通过 API 上传
      const response = await fetch('/api/upload-oss', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: fileOrUrl, filename }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || '上传失败');
      }
      return result.url;
    } else {
      // File 对象，使用 FormData 上传
      const formData = new FormData();
      formData.append('file', fileOrUrl);
      formData.append('filename', filename);

      const response = await fetch('/api/upload-oss', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || '上传失败');
      }
      return result.url;
    }
  } catch (error) {
    console.error('OSS upload error:', error);
    // 如果是URL，直接返回
    if (typeof fileOrUrl === 'string' && fileOrUrl.startsWith('http')) {
      return fileOrUrl;
    }
    throw error;
  }
};

// 上传视频到OSS（通过 API 路由）
export const uploadVideoToOSS = async (file: File): Promise<string> => {
  try {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('filename', `video-${Date.now()}`);

    const response = await fetch('/api/upload-oss', {
      method: 'POST',
      body: formData,
    });

    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.error || '视频上传失败');
    }
    return result.url;
  } catch (error) {
    console.error('OSS video upload error:', error);
    throw new Error('视频上传失败');
  }
};

// 提交视频任务 - 支持多模型
export const submitVideoTaskAPI = async (
  item: VideoItem,
  modelId?: VideoModelId
): Promise<{ taskId: string | null; error?: string }> => {
  const model = VIDEO_MODELS[modelId || item.model || DEFAULT_VIDEO_MODEL];

  const requestBody: Record<string, unknown> = {
    prompt: item.prompt,
    image: item.firstFrame,
    ...model.defaultParams,
  };

  // 只有当存在尾帧且模型支持尾帧时才添加
  if (item.lastFrame && model.lastFrameKey) {
    requestBody[model.lastFrameKey] = item.lastFrame;
  }

  try {
    const response = await fetch(model.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${getApiKey()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    const data = await response.json();
    if (!response.ok || data.code !== 200) {
      throw new Error(
        data.error?.message || data.message || `请求失败: ${response.status}`
      );
    }

    const taskId = data.data?.id || data.id || null;
    return { taskId };
  } catch (error: unknown) {
    const err = error as Error;
    return { taskId: null, error: err.message };
  }
};

// 轮询视频结果
export const pollVideoResultAPI = async (
  taskId: string,
  shouldContinue: () => boolean
): Promise<{ videoUrl?: string; error?: string }> => {
  const maxAttempts = 120; // 增加超时时间
  let attempts = 0;

  while (attempts < maxAttempts && shouldContinue()) {
    try {
      const response = await fetch(`${VIDEO_RESULT_URL}/${taskId}/result`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${getApiKey()}` },
      });

      const data = await response.json();
      const result = data.data || data;
      const status = result.status;

      if (status === 'succeeded' || status === 'completed') {
        const videoUrl =
          result.outputs?.[0] || result.output?.video_url || result.video_url;
        return { videoUrl };
      } else if (status === 'failed' || status === 'error') {
        return { error: result.error || '视频生成失败' };
      }

      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
      attempts++;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
      attempts++;
    }
  }

  return { error: '轮询超时' };
};

// 合并视频
export const mergeVideosAPI = async (
  videoUrls: string[]
): Promise<{ success: boolean; videoUrl?: string; error?: string }> => {
  try {
    const response = await fetch('/api/merge-videos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoUrls }),
    });

    const data = await response.json();

    if (!response.ok) {
      return { success: false, error: data.error || '合并失败' };
    }

    return { success: true, videoUrl: data.videoUrl };
  } catch (error: unknown) {
    const err = error as Error;
    return { success: false, error: err.message };
  }
};
