'use client';

import { memo, useState } from 'react';
import { Handle, Position, NodeProps } from 'reactflow';
import { User, Loader2, AlertCircle, ZoomIn, RefreshCw, Edit3, X, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CharacterNodeData, NodeStatus } from '@/types/workflow';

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
    border: 'border-violet-500/70',
    bg: 'bg-violet-950/80',
    glow: 'glow-violet animate-pulse-glow',
    text: 'text-violet-400',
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

function CharacterNode({ data }: NodeProps<CharacterNodeData>) {
  const { label, status, imageUrl, prompt, characterName, error, onPreview, onRegenerate, onEditPrompt } = data;
  const config = statusConfig[status];
  const [isHovering, setIsHovering] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedPrompt, setEditedPrompt] = useState(prompt || '');

  const handleClick = () => {
    if (isEditing) return;
    if (imageUrl && onPreview) {
      onPreview({
        type: 'image',
        url: imageUrl,
        title: characterName || label,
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
    if (!isEditing) {
      setIsHovering(true);
    }
  };

  const handleMouseLeave = () => {
    setIsHovering(false);
  };

  // 编辑模式 UI
  if (isEditing) {
    return (
      <div
        className={cn(
          'rounded-xl border-2 overflow-hidden w-[280px]',
          'transition-all duration-300 backdrop-blur-sm',
          'border-violet-500/70 bg-violet-950/80'
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <Handle
          type="target"
          position={Position.Left}
          className="w-2! h-2! bg-slate-600! border! border-slate-400!"
        />

        <div className="p-3">
          <div className="text-xs font-medium text-violet-400 mb-2">编辑角色提示词 - {characterName || label}</div>
          <textarea
            value={editedPrompt}
            onChange={(e) => setEditedPrompt(e.target.value)}
            className="w-full h-24 px-2 py-1.5 text-xs bg-slate-800/80 border border-slate-600/50 rounded-lg text-slate-200 resize-none focus:outline-none focus:border-violet-500/50"
            placeholder="输入角色参考图生成提示词..."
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
              className="px-2 py-1 rounded bg-violet-600 hover:bg-violet-500 text-white text-xs flex items-center gap-1"
            >
              <Check className="w-3 h-3" />
              保存并重新生成
            </button>
          </div>
        </div>

        <Handle
          type="source"
          position={Position.Right}
          className="w-2! h-2! bg-slate-600! border! border-slate-400!"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'rounded-xl border-2 overflow-hidden cursor-pointer w-[120px]',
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
        className="w-2! h-2! bg-slate-600! border! border-slate-400! hover:bg-violet-500! transition-colors"
      />

      {/* 图片预览区域 - 1:1 比例 */}
      <div className="relative w-full h-[100px] bg-slate-800/50 flex items-center justify-center overflow-hidden group">
        {status === 'success' && imageUrl ? (
          <>
            <img
              src={imageUrl}
              alt={characterName || label}
              className="w-full h-full object-cover"
            />
            {/* 悬浮操作层 */}
            <div className={cn(
              'absolute inset-0 bg-black/60 flex items-center justify-center gap-2 backdrop-blur-sm transition-opacity',
              isHovering ? 'opacity-100' : 'opacity-0'
            )}>
              <button
                onClick={handleClick}
                className="w-8 h-8 rounded-full bg-white/20 border border-white/30 flex items-center justify-center hover:bg-white/30 transition-colors"
                title="查看大图"
              >
                <ZoomIn className="w-4 h-4 text-white" />
              </button>
              {onEditPrompt && (
                <button
                  onClick={handleEditClick}
                  className="w-8 h-8 rounded-full bg-blue-500/50 border border-blue-400/50 flex items-center justify-center hover:bg-blue-500/70 transition-colors"
                  title="编辑提示词"
                >
                  <Edit3 className="w-4 h-4 text-white" />
                </button>
              )}
              {onRegenerate && (
                <button
                  onClick={handleRegenerate}
                  className="w-8 h-8 rounded-full bg-violet-500/50 border border-violet-400/50 flex items-center justify-center hover:bg-violet-500/70 transition-colors"
                  title="重新生成"
                >
                  <RefreshCw className="w-4 h-4 text-white" />
                </button>
              )}
            </div>
          </>
        ) : status === 'running' ? (
          <div className="flex flex-col items-center gap-2">
            <div className="relative">
              <div className="w-10 h-10 rounded-full border-2 border-violet-500/30 border-t-violet-500 animate-spin" />
              <Loader2 className="w-5 h-5 text-violet-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
            </div>
            <span className="text-xs text-violet-400 font-medium">生成中...</span>
          </div>
        ) : status === 'error' ? (
          <div className="flex flex-col items-center gap-2 px-2">
            <div className="w-8 h-8 rounded-full bg-red-500/20 flex items-center justify-center">
              <AlertCircle className="w-5 h-5 text-red-400" />
            </div>
            <span className="text-xs text-red-400 text-center line-clamp-2">{error || '生成失败'}</span>
            {/* 错误状态下的操作按钮 */}
            <div className="flex gap-1">
              {onEditPrompt && (
                <button
                  onClick={handleEditClick}
                  className="px-2 py-1 rounded bg-blue-500/80 hover:bg-blue-400 text-white text-xs transition-all flex items-center gap-1"
                >
                  <Edit3 className="w-3 h-3" />
                  编辑
                </button>
              )}
              {onRegenerate && (
                <button
                  onClick={handleRegenerate}
                  className="px-2 py-1 rounded bg-violet-500/80 hover:bg-violet-400 text-white text-xs transition-all flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  重试
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-slate-700/50 border border-slate-600/50 flex items-center justify-center">
              <User className="w-5 h-5 text-slate-500" />
            </div>
            <span className="text-xs text-slate-500">等待生成</span>
          </div>
        )}
      </div>

      {/* 角色名称 */}
      <div className="px-2 py-1.5 bg-slate-800/80 border-t border-slate-700/50">
        <div className="text-xs font-medium text-slate-300 truncate text-center">
          {characterName || label}
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="w-2! h-2! bg-slate-600! border! border-slate-400! hover:bg-violet-500! transition-colors"
      />
    </div>
  );
}

export default memo(CharacterNode);
