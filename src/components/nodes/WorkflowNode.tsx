'use client';

import { memo, useState } from 'react';
import { Handle, Position, NodeProps } from 'reactflow';
import { Check, X, Loader2, Eye, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WorkflowNodeData, NodeStatus } from '@/types/workflow';

const statusConfig: Record<NodeStatus, {
  bg: string;
  border: string;
  glow: string;
  iconBg: string;
  text: string;
}> = {
  pending: {
    bg: 'bg-slate-900/80',
    border: 'border-slate-600/50',
    glow: '',
    iconBg: 'bg-slate-700',
    text: 'text-slate-400',
  },
  running: {
    bg: 'bg-blue-950/80',
    border: 'border-blue-500/70',
    glow: 'glow-blue animate-pulse-glow',
    iconBg: 'bg-blue-500',
    text: 'text-blue-400',
  },
  success: {
    bg: 'bg-emerald-950/80',
    border: 'border-emerald-500/70',
    glow: 'glow-green',
    iconBg: 'bg-emerald-500',
    text: 'text-emerald-400',
  },
  error: {
    bg: 'bg-red-950/80',
    border: 'border-red-500/70',
    glow: 'glow-red',
    iconBg: 'bg-red-500',
    text: 'text-red-400',
  },
};

const StatusIcon = ({ status }: { status: NodeStatus }) => {
  switch (status) {
    case 'success':
      return <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />;
    case 'error':
      return <X className="w-3.5 h-3.5 text-white" strokeWidth={3} />;
    case 'running':
      return <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />;
    default:
      return <div className="w-2 h-2 rounded-full bg-slate-500" />;
  }
};

function WorkflowNode({ data }: NodeProps<WorkflowNodeData>) {
  const { label, icon, description, status, onPreview, previewData, onBatchRegenerate } = data;
  const config = statusConfig[status];
  const hasPreview = status === 'success' && previewData && onPreview;
  const canBatchRegenerate = status === 'success' && onBatchRegenerate;
  const [isHovering, setIsHovering] = useState(false);

  const handleClick = () => {
    if (hasPreview && previewData) {
      onPreview({
        type: previewData.type,
        text: previewData.text,
        title: previewData.title,
        editable: previewData.editable,
        onSaveText: previewData.onSaveText,
      });
    }
  };

  const handleBatchRegenerate = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onBatchRegenerate) {
      onBatchRegenerate();
    }
  };

  return (
    <div
      className={cn(
        'relative px-4 py-3 rounded-xl border-2 min-w-[180px] backdrop-blur-sm',
        'transition-all duration-300 node-hover-effect',
        config.bg,
        config.border,
        config.glow,
        hasPreview && 'cursor-pointer hover:border-emerald-400'
      )}
      onClick={handleClick}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
    >
      {/* 左侧连接点 */}
      <Handle
        type="target"
        position={Position.Left}
        className="!w-3 !h-3 !bg-slate-600 !border-2 !border-slate-400 hover:!bg-blue-500 transition-colors"
      />

      <div className="flex items-center gap-3">
        {/* 图标容器 */}
        {icon && (
          <div className={cn(
            'flex items-center justify-center w-10 h-10 rounded-lg',
            'bg-gradient-to-br from-slate-700 to-slate-800',
            'border border-slate-600/50',
            config.text
          )}>
            {icon}
          </div>
        )}

        {/* 文字内容 */}
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-sm text-slate-100 flex items-center gap-1.5">
            {label}
            {hasPreview && (
              <Eye className="w-3.5 h-3.5 text-emerald-400" />
            )}
          </div>
          {description && (
            <div className={cn(
              'text-xs mt-0.5 truncate max-w-[120px]',
              config.text
            )}>
              {description}
            </div>
          )}
        </div>

        {/* 状态指示器 */}
        <div className={cn(
          'flex items-center justify-center w-6 h-6 rounded-full',
          'transition-all duration-300',
          config.iconBg
        )}>
          <StatusIcon status={status} />
        </div>

        {/* 批量重新生成按钮 - 悬停时显示 */}
        {canBatchRegenerate && isHovering && (
          <button
            onClick={handleBatchRegenerate}
            className="absolute -top-2 -right-2 p-1.5 rounded-full bg-amber-500 hover:bg-amber-400 text-white transition-all shadow-lg z-10"
            title="批量重新生成全部"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* 右侧连接点 */}
      <Handle
        type="source"
        position={Position.Right}
        className="!w-3 !h-3 !bg-slate-600 !border-2 !border-slate-400 hover:!bg-blue-500 transition-colors"
      />
    </div>
  );
}

export default memo(WorkflowNode);
