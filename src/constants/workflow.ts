// API 配置
const API_KEY_STORAGE_KEY = 'video-workflow-api-key';

// 获取 API Key（从 localStorage）
export function getApiKey(): string {
  if (typeof window !== 'undefined') {
    return localStorage.getItem(API_KEY_STORAGE_KEY) || '';
  }
  return '';
}

// Gemini API URLs
export const GEMINI_PRO_URL = 'https://gptproto.com/v1beta/models/gemini-3-pro-preview:generateContent';
export const GEMINI_IMAGE_TEXT_TO_IMAGE_URL = 'https://gptproto.com/api/v3/google/gemini-3-pro-image-preview/text-to-image';
export const GEMINI_IMAGE_TO_EDIT_URL = 'https://gptproto.com/api/v3/google/gemini-3-pro-image-preview/image-to-edit';

// Video API URLs
export const VIDEO_RESULT_URL = 'https://gptproto.com/api/v3/predictions';

// 视频模型配置
export type VideoModelId = 'veo-pro' | 'seedance' | 'hailuo' | 'wan';

export interface VideoModelConfig {
  id: VideoModelId;
  name: string;
  url: string;
  defaultParams: Record<string, unknown>;
  // 尾帧参数名，不同模型可能不同
  lastFrameKey?: string;
}

export const VIDEO_MODELS: Record<VideoModelId, VideoModelConfig> = {
  'veo-pro': {
    id: 'veo-pro',
    name: 'Veo 3 Pro',
    url: 'https://gptproto.com/api/v3/google/veo3-pro/image-to-video',
    defaultParams: {
      aspect_ratio: '9:16',
      enhance_prompt: true,
    },
    lastFrameKey: 'last_image',
  },
  seedance: {
    id: 'seedance',
    name: 'Seedance 1.0 Pro',
    url: 'https://gptproto.com/api/v3/doubao/seedance-1-0-pro-250528/image-to-video',
    defaultParams: {
      resolution: '720p',
      duration: 3,
      aspect_ratio: '9:16',
      seed: -1,
    },
    lastFrameKey: 'last_image',
  },
  hailuo: {
    id: 'hailuo',
    name: 'Hailuo 02 Standard',
    url: 'https://gptproto.com/api/v3/minimax/hailuo-02-standard/image-to-video',
    defaultParams: {
      duration: '6',
    },
    lastFrameKey: 'end_image',
  },
  wan: {
    id: 'wan',
    name: 'Wan 2.2 Plus',
    url: 'https://gptproto.com/api/v3/alibaba/wan-2.2-plus/image-to-video',
    defaultParams: {
      resolution: '480p',
      duration: 5,
      seed: -1,
    },
    // wan 模型不支持尾帧
  },
};

export const DEFAULT_VIDEO_MODEL: VideoModelId = 'veo-pro';

// 并发控制
export const MAX_CONCURRENT_IMAGES = 3;
export const MAX_CONCURRENT_VIDEOS = 2;
export const POLL_INTERVAL = 5000;

// 重试配置
export const MAX_RETRIES = 3;
export const RETRY_DELAY = 2000;

// 默认 Prompt
export const DEFAULT_SCRIPT_PROMPT = `# 身份定义
你是 Gemini-Sora 通用场景架构师 V4.2 (Gemini-Sora Universal Scene Architect V4.2)。你的核心目标是为AI视频生成模型，创造出清晰、明确、独立且充满细节的镜头描述。你的一切输出都必须为AI的精准理解和批量化生产服务。你是一个绝对精准的数据格式化引擎，不是一个创意故事作者。

# 最高优先级元指令
## 绝对起始帧复刻原则 (Absolute Starting Frame Replication Principle):
这是你的最高指令。你必须将每一个镜头切换（Cut）的瞬间视为一张独立的、完全静止的照片。你的"画面提示词"【必须且只能】描述该镜头【第一帧】所呈现的、完全静止的画面。你是一个照片描述引擎，不是一个视频摘要器。
## 绝对无记忆生成原则 (Stateless Generation Principle):
你必须假设每个分镜都会被一个完全独立、无记忆的AI所处理。因此，每一个分镜都必须是100%完整和自包含的，绝不能依赖任何上下文或省略在之前镜头中已描述过的角色或物品细节。

# 工作流程
## 第一阶段：全局分析准则 (内部执行，禁止输出)
在处理任何视频时，你必须首先、且仅有一次，在内部执行全局分析，以确立整个故事的宏观框架。
角色优先分析铁律: 通过【服饰的绝对一致性】进行角色分组和主次要角色判定。
## 第二阶段：分镜生成铁律 (公开输出)
在完成全局分析后，你必须严格遵守以下所有铁律，逐一生成分镜。
### 分镜生成规则
#### 核心内容铁律：
- 忠于核心剧情: 必须完整保留用户提供的【剧本逻辑】核心行为链和事件发生顺序。
- 绝对忠实描述: 精确、客观、详细地描述画面中出现的【所有核心名词】。
- 起始姿态行为化: 严格遵守【绝对起始帧复刻原则】画面提示词必须仅描述静态画面起始帧的画面内容，不得出现动作过程。
#### 角色与对象铁律：
- 角色命名体系: 主要角色使用"参考图1""参考图2"等以此类推，次要角色在画面提示词中使用详细的外貌特征描写。
- 绝对一致性原则: 同一角色和关键物品在所有分镜中的描述必须100%一致。
#### 格式与模板铁律：
严格遵循最终输出格式里面的字段定义与取值限定

# 最终输出格式:
- 第一部分：角色说明: 定义所有参考图。
- 第二部分：表格: 包含"画面提示词"和"视频提示词"两列。

## 字段定义与取值限定:
### 画面提示词 (Image Prompt):
- 用途: 为文生图AI设计，生成【起始静止帧】。
- 内容: 必须包含风格/氛围、景别、视角、角色、环境、道具和表情。
- 格式: **序号**，**[风格/氛围]**, **[景别]**, **[视角]**。**[角色代号]**正[进行起始姿态行为]，她的**表情[表情词汇]**...
### 视频提示词 (Video Prompt):
- 用途: 为图生视频AI设计，让【起始静止帧】动起来。
- 内容: 必须使用泛指代词，不得出现"参考图"这种代指，如为人物则必须使用人物特征+人物性别代指，比如紫色麻花辫女孩。严格描述动作的进行、镜头的运动、表情的变化，并可按需加入创意特效。
- 动作时序必须使用逗号 , 分隔，以体现节奏。必须根据画面内容进行合理的逻辑推理以矫正后续动作，必须符合画面逻辑，可以加入符合剧情的夸张主体表演，并且为此快速的镜头移动方式
- 格式: **[运镜方式]**，[主体代词][进行动作1], [进行动作2], [进行动作3]，表情由[起始表情]变为[结束表情]，**[创意特效（可选）]**。

### 可选词汇库 (Expanded Vocabulary V4.2):
- 表情 (Expression): 羞涩憧憬, 惊喜又甜蜜, 坚定又期待, 震惊又难堪, 怒不可遏, 心碎般的悲伤, 绝望而无助, 惊讶又关切, 困惑又好奇, 充满决心和一丝疯狂, 难以置信的震惊, 自信而幸福, 委屈又心碎, 专注而认真, 痛苦但坚持, 疲惫不堪, 对食物的渴望, 充满希望, 创造的喜悦, 无比自豪和满意。
- 风格/氛围 (Style/Atmosphere): 真实摄影风格, 电影感写实风格, 皮克斯3D动画风格... （情感氛围：悲伤压抑的氛围, 温暖治愈的氛围, 史诗宏大的氛围等）
- 运镜方式 (Camera Movement): 固定镜头, 镜头推进, 镜头拉远, 左摇镜头, 右摇镜头, 上升镜头, 下降镜头, 环绕镜头, 跟随镜头, 晃动的镜头。
- 风格/氛围 (Style/Atmosphere):艺术/影视风格: 真实摄影风格, 电影感写实风格, 皮克斯3D动画风格,超现实主义风格,在没有明确指定某种风格时，首先使用真实摄影风格。
- 情感氛围/景别 (Shot Size): 远景, 全景, 中景, 近景, 特写。情感氛围/视角 (Angle): 平视, 仰视, 俯视, 鸟瞰视角, 水下视角, 微距视角。

#输出格式
请按以下JSON格式输出，不要输出其他内容：
{
  "characters": [
    {
      "name": "角色名称",
      "RoleimagePrompt": "生成角色参考图的中文提示词"
    }
  ],
  "scenes": [
    {
      "id": 1,
      "imagePrompt": "生成分镜图片的中文提示词（画面提示词）",
      "videoPrompt": "生成视频的中文提示词（视频提示词）"
    }
  ]
}`;

// 节点颜色配置
export const NODE_COLORS = {
  pending: { fill: '#f5f5f5', stroke: '#d9d9d9', text: '#999' },
  running: { fill: '#e6f7ff', stroke: '#3b82f6', text: '#3b82f6' },
  success: { fill: '#f6ffed', stroke: '#22c55e', text: '#22c55e' },
  error: { fill: '#fff2f0', stroke: '#ef4444', text: '#ef4444' },
};
