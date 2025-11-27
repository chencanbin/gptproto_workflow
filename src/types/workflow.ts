// 工作流阶段
export type WorkflowStage = 'idle' | 'script' | 'characters' | 'images' | 'videos' | 'merging' | 'completed' | 'error';

// 节点状态
export type NodeStatus = 'pending' | 'running' | 'success' | 'error';

// 脚本解析结果
export interface ScriptResult {
  characters: CharacterItem[];
  scenes: SceneItem[];
}

// 角色项
export interface CharacterItem {
  id: string;
  name: string;
  description: string;
  imagePrompt: string;
  imageUrl?: string;
  ossUrl?: string;
  status: 'pending' | 'generating' | 'uploading' | 'done' | 'error';
  error?: string;
}

// 场景项
export interface SceneItem {
  id: number;
  imagePrompt: string;
  videoPrompt: string;
  imageUrl?: string;
  ossUrl?: string;
  imageStatus: 'pending' | 'generating' | 'uploading' | 'done' | 'error';
  videoUrl?: string;
  videoTaskId?: string;
  videoStatus: 'pending' | 'submitting' | 'polling' | 'done' | 'error';
  error?: string;
}

// 图片项 (保留兼容)
export interface ImageItem {
  id: string;
  index: number;
  prompt: string;
  imageUrl?: string;
  ossUrl?: string;
  status: 'pending' | 'generating' | 'uploading' | 'done' | 'error';
  error?: string;
}

// 视频模型ID类型
export type VideoModelId = 'veo-pro' | 'seedance' | 'hailuo' | 'wan';

// 视频项
export interface VideoItem {
  id: string;
  index: number;
  prompt: string;
  firstFrame: string;
  lastFrame?: string;  // 尾帧可选，最后一个视频可能没有尾帧
  videoUrl?: string;
  taskId?: string;
  status: 'pending' | 'submitting' | 'polling' | 'done' | 'error';
  error?: string;
  model?: VideoModelId;  // 使用的视频模型
}

// 工作流日志
export interface WorkflowLog {
  time: string;
  type: 'info' | 'success' | 'error' | 'warning';
  message: string;
}

// 预览内容
export interface PreviewContent {
  type: 'image' | 'video' | 'text';
  url?: string;
  text?: string;
  title: string;
  prompt?: string;
  editable?: boolean;  // 是否可编辑（脚本分析结果）
  onSaveText?: (text: string) => void;  // 保存编辑后的文本
}

// React Flow 节点数据 - 基础
export interface WorkflowNodeData {
  label: string;
  icon?: React.ReactNode;
  description?: string;
  status: NodeStatus;
  nodeType: 'main' | 'small';
  onPreview?: (content: PreviewContent) => void;
  previewData?: {
    type: 'text';
    text: string;
    title: string;
    editable?: boolean;
    onSaveText?: (text: string) => void;
  };
  onBatchRegenerate?: () => void;  // 批量重新生成回调
}

// 图片节点数据
export interface ImageNodeData {
  label: string;
  status: NodeStatus;
  imageUrl?: string;
  prompt?: string;
  error?: string;
  canRegenerate?: boolean;
  onPreview?: (content: PreviewContent) => void;
  onRegenerate?: () => void;
  onEditPrompt?: (prompt: string) => void;
}

// 角色节点数据
export interface CharacterNodeData {
  label: string;
  status: NodeStatus;
  imageUrl?: string;
  prompt?: string;
  characterName?: string;
  description?: string;
  error?: string;
  onPreview?: (content: PreviewContent) => void;
  onRegenerate?: () => void;
  onEditPrompt?: (prompt: string) => void;
}

// 视频节点数据
export interface VideoNodeData {
  label: string;
  status: NodeStatus;
  videoUrl?: string;
  thumbnailUrl?: string;
  prompt?: string;
  error?: string;
  currentModel?: VideoModelId;
  isMergedVideo?: boolean;  // 是否为合并视频（用于显示下载按钮）
  onPreview?: (content: PreviewContent) => void;
  onRegenerate?: () => void;
  onEditPrompt?: (prompt: string) => void;
  onRegenerateWithModel?: (modelId: VideoModelId) => void;
  onDownload?: () => void;
}

// 合并节点数据
export interface MergeNodeData {
  label: string;
  status: NodeStatus;
  videoUrl?: string;
  error?: string;
  onPreview?: (content: PreviewContent) => void;
}
