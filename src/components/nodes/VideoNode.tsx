'use client';

import { memo, useRef, useState } from 'react';
import { Handle, Position, NodeProps } from 'reactflow';
import { Video, Loader2, AlertCircle, Play, RefreshCw, Edit3, X, Check, Maximize2, Film, Download } from 'lucide-react';
import { cn } from '@/lib/utils';
import { VIDEO_MODELS } from '@/constants/workflow';
import type { VideoNodeData, NodeStatus, VideoModelId } from '@/types/workflow';

const statusConfig: Record<NodeStatus, {
  border: string;
  bg: string;
  glow: string;
  text: string;
}> = {
  pending: {
    border: 'border-slate-600/50',
    bg: 'bg-slate-900/80',
    glow: '',
    text: 'text-slate-500',
  },
  running: {
    border: 'border-blue-500/70',
    bg: 'bg-blue-950/80',
    glow: 'glow-blue animate-pulse-glow',
    text: 'text-blue-400',
  },
  success: {
    border: 'border-emerald-500/70',
    bg: 'bg-emerald-950/80',
    glow: 'glow-green',
    text: 'text-emerald-400',
  },
  error: {
    border: 'border-red-500/70',
    bg: 'bg-red-950/80',
    glow: 'glow-red',
    text: 'text-red-400',
  },
};

function VideoNode({ data }: NodeProps<VideoNodeData>) {
  const { label, status, videoUrl, thumbnailUrl, prompt, error, currentModel, isMergedVideo, onPreview, onRegenerate, onEditPrompt, onRegenerateWithModel, onDownload } = data;
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isHovering, setIsHovering] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSelectingModel, setIsSelectingModel] = useState(false);
  const [editedPrompt, setEditedPrompt] = useState(prompt || '');
  const [selectedModel, setSelectedModel] = useState<VideoModelId>(currentModel || 'veo-pro');
  const config = statusConfig[status];

  const handleClick = () => {
    if (isEditing) return;
    if (videoUrl && onPreview) {
      onPreview({
        type: 'video',
        url: videoUrl,
        title: label,
        prompt,
      });
    }
  };

  const handleRegenerate = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onRegenerate && status !== 'running') {
      onRegenerate();
    }
  };

  const handleEditClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditedPrompt(prompt || '');
    setIsEditing(true);
  };

  const handleSavePrompt = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onEditPrompt && editedPrompt.trim()) {
      onEditPrompt(editedPrompt.trim());
    }
    setIsEditing(false);
  };

  const handleCancelEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsEditing(false);
    setEditedPrompt(prompt || '');
  };

  const handleMouseEnter = () => {
    if (!isEditing && !isSelectingModel) {
      setIsHovering(true);
      if (videoRef.current && videoUrl) {
        videoRef.current.play().catch(() => {});
      }
    }
  };

  const handleMouseLeave = () => {
    setIsHovering(false);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  };

  const handleSelectModelClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedModel(currentModel || 'seedance');
    setIsSelectingModel(true);
  };

  const handleConfirmModel = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onRegenerateWithModel) {
      onRegenerateWithModel(selectedModel);
    }
    setIsSelectingModel(false);
  };

  const handleCancelModelSelect = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsSelectingModel(false);
  };

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDownload) {
      onDownload();
    } else if (videoUrl) {
      // 默认下载行为
      const link = document.createElement('a');
      link.href = videoUrl;
      link.download = `${label}.mp4`;
      link.target = '_blank';
      link.click();
    }
  };

  // 模型选择模式 UI
  if (isSelectingModel) {
    return (
      <div
        className={cn(
          'rounded-xl border-2 overflow-hidden w-[200px]',
          'transition-all duration-300 backdrop-blur-sm',
          'border-violet-500/70 bg-violet-950/80'
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <Handle
          type="target"
          position={Position.Left}
          className="w-2.5! h-2.5! bg-slate-600! border! border-slate-400!"
        />

        <div className="p-3">
          <div className="text-xs font-medium text-violet-400 mb-2 flex items-center gap-1">
            <Film className="w-3 h-3" />
            选择视频模型
          </div>
          <div className="space-y-1">
            {Object.values(VIDEO_MODELS).map((model) => (
              <button
                key={model.id}
                onClick={() => setSelectedModel(model.id)}
                className={cn(
                  'w-full px-2 py-1.5 rounded text-xs text-left transition-all',
                  selectedModel === model.id
                    ? 'bg-violet-500/30 border border-violet-400/50 text-violet-200'
                    : 'bg-slate-800/50 border border-slate-600/30 text-slate-300 hover:bg-slate-700/50'
                )}
              >
                {model.name}
              </button>
            ))}
          </div>
          <div className="flex justify-end gap-2 mt-3">
            <button
              onClick={handleCancelModelSelect}
              className="px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-300 text-xs flex items-center gap-1"
            >
              <X className="w-3 h-3" />
              取消
            </button>
            <button
              onClick={handleConfirmModel}
              className="px-2 py-1 rounded bg-violet-600 hover:bg-violet-500 text-white text-xs flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              重新生成
            </button>
          </div>
        </div>

        <Handle
          type="source"
          position={Position.Right}
          className="w-2.5! h-2.5! bg-slate-600! border! border-slate-400!"
        />
      </div>
    );
  }

  // 编辑模式 UI
  if (isEditing) {
    return (
      <div
        className={cn(
          'rounded-xl border-2 overflow-hidden w-[280px]',
          'transition-all duration-300 backdrop-blur-sm',
          'border-amber-500/70 bg-amber-950/80'
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <Handle
          type="target"
          position={Position.Left}
          className="w-2.5! h-2.5! bg-slate-600! border! border-slate-400!"
        />

        <div className="p-3">
          <div className="text-xs font-medium text-amber-400 mb-2">编辑视频提示词</div>
          <textarea
            value={editedPrompt}
            onChange={(e) => setEditedPrompt(e.target.value)}
            className="w-full h-24 px-2 py-1.5 text-xs bg-slate-800/80 border border-slate-600/50 rounded-lg text-slate-200 resize-none focus:outline-none focus:border-amber-500/50"
            placeholder="输入视频生成提示词..."
            autoFocus
          />
          <div className="flex justify-end gap-2 mt-2">
            <button
              onClick={handleCancelEdit}
              className="px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-300 text-xs flex items-center gap-1"
            >
              <X className="w-3 h-3" />
              取消
            </button>
            <button
              onClick={handleSavePrompt}
              className="px-2 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white text-xs flex items-center gap-1"
            >
              <Check className="w-3 h-3" />
              保存并重新生成
            </button>
          </div>
        </div>

        <Handle
          type="source"
          position={Position.Right}
          className="w-2.5! h-2.5! bg-slate-600! border! border-slate-400!"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'rounded-xl border-2 overflow-hidden cursor-pointer w-[150px]',
        'transition-all duration-300 node-hover-effect backdrop-blur-sm',
        config.border,
        config.bg,
        config.glow
      )}
      onClick={handleClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="w-2.5! h-2.5! bg-slate-600! border! border-slate-400! hover:bg-blue-500! transition-colors"
      />

      {/* 视频预览区域 */}
      <div className="relative w-full h-[85px] bg-slate-800/50 flex items-center justify-center overflow-hidden group">
        {status === 'success' && videoUrl ? (
          <>
            <video
              ref={videoRef}
              src={videoUrl}
              className="w-full h-full object-cover"
              muted
              loop
              playsInline
              poster={thumbnailUrl}
            />
            {/* 悬浮操作层 */}
            <div className={cn(
              'absolute inset-0 bg-black/60 flex items-center justify-center gap-2 backdrop-blur-sm transition-opacity',
              isHovering ? 'opacity-100' : 'opacity-0'
            )}>
              <button
                onClick={handleClick}
                className="w-8 h-8 rounded-full bg-white/20 border border-white/30 flex items-center justify-center hover:bg-white/30 transition-colors"
                title="播放视频"
              >
                <Maximize2 className="w-4 h-4 text-white" />
              </button>
              {/* 下载按钮 - 合并视频显示 */}
              {isMergedVideo && (
                <button
                  onClick={handleDownload}
                  className="w-8 h-8 rounded-full bg-emerald-500/50 border border-emerald-400/50 flex items-center justify-center hover:bg-emerald-500/70 transition-colors"
                  title="下载视频"
                >
                  <Download className="w-4 h-4 text-white" />
                </button>
              )}
              {onEditPrompt && (
                <button
                  onClick={handleEditClick}
                  className="w-8 h-8 rounded-full bg-blue-500/50 border border-blue-400/50 flex items-center justify-center hover:bg-blue-500/70 transition-colors"
                  title="编辑提示词"
                >
                  <Edit3 className="w-4 h-4 text-white" />
                </button>
              )}
              {onRegenerateWithModel && (
                <button
                  onClick={handleSelectModelClick}
                  className="w-8 h-8 rounded-full bg-violet-500/50 border border-violet-400/50 flex items-center justify-center hover:bg-violet-500/70 transition-colors"
                  title="换模型重新生成"
                >
                  <Film className="w-4 h-4 text-white" />
                </button>
              )}
              {onRegenerate && (
                <button
                  onClick={handleRegenerate}
                  className="w-8 h-8 rounded-full bg-amber-500/50 border border-amber-400/50 flex items-center justify-center hover:bg-amber-500/70 transition-colors"
                  title="重新生成"
                >
                  <RefreshCw className="w-4 h-4 text-white" />
                </button>
              )}
            </div>
            {/* 播放图标 - 非悬停时显示 */}
            {!isHovering && (
              <div className="absolute inset-0 bg-black/50 flex items-center justify-center backdrop-blur-[2px]">
                <div className="w-10 h-10 rounded-full bg-white/20 border border-white/30 flex items-center justify-center">
                  <Play className="w-5 h-5 text-white ml-0.5" fill="currentColor" />
                </div>
              </div>
            )}
          </>
        ) : status === 'running' ? (
          <div className="flex flex-col items-center gap-2">
            <div className="relative">
              <div className="w-10 h-10 rounded-full border-2 border-blue-500/30 border-t-blue-500 animate-spin" />
              <Loader2 className="w-5 h-5 text-blue-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
            </div>
            <span className="text-xs text-blue-400 font-medium">生成中...</span>
          </div>
        ) : status === 'error' ? (
          <div className="flex flex-col items-center gap-2 px-2">
            <div className="w-8 h-8 rounded-full bg-red-500/20 flex items-center justify-center">
              <AlertCircle className="w-5 h-5 text-red-400" />
            </div>
            <span className="text-xs text-red-400 text-center line-clamp-2">{error || '生成失败'}</span>
            {/* 错误状态下的操作按钮 */}
            <div className="flex gap-1 flex-wrap justify-center">
              {onEditPrompt && (
                <button
                  onClick={handleEditClick}
                  className="px-2 py-1 rounded bg-blue-500/80 hover:bg-blue-400 text-white text-xs transition-all flex items-center gap-1"
                >
                  <Edit3 className="w-3 h-3" />
                  编辑
                </button>
              )}
              {onRegenerateWithModel && (
                <button
                  onClick={handleSelectModelClick}
                  className="px-2 py-1 rounded bg-violet-500/80 hover:bg-violet-400 text-white text-xs transition-all flex items-center gap-1"
                >
                  <Film className="w-3 h-3" />
                  换模型
                </button>
              )}
              {onRegenerate && (
                <button
                  onClick={handleRegenerate}
                  className="px-2 py-1 rounded bg-amber-500/80 hover:bg-amber-400 text-white text-xs transition-all flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  重试
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <div className="w-10 h-10 rounded-lg bg-slate-700/50 border border-slate-600/50 flex items-center justify-center">
              <Video className="w-5 h-5 text-slate-500" />
            </div>
            <span className="text-xs text-slate-500">等待生成</span>
          </div>
        )}
      </div>

      {/* 标签 */}
      <div className="px-3 py-2 bg-slate-800/80 border-t border-slate-700/50">
        <div className="text-xs font-medium text-slate-300 truncate text-center">
          {label}
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="w-2.5! h-2.5! bg-slate-600! border! border-slate-400! hover:bg-blue-500! transition-colors"
      />
    </div>
  );
}

export default memo(VideoNode);
