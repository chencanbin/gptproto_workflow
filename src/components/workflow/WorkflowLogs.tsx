'use client';

import { useEffect, useRef } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Terminal, Info, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WorkflowLog } from '@/types/workflow';

interface WorkflowLogsProps {
  logs: WorkflowLog[];
}

const logConfig: Record<WorkflowLog['type'], {
  icon: React.ElementType;
  color: string;
  bg: string;
}> = {
  info: {
    icon: Info,
    color: 'text-blue-400',
    bg: 'bg-blue-500/10',
  },
  success: {
    icon: CheckCircle,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
  },
  error: {
    icon: XCircle,
    color: 'text-red-400',
    bg: 'bg-red-500/10',
  },
  warning: {
    icon: AlertTriangle,
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
  },
};

export function WorkflowLogs({ logs }: WorkflowLogsProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  if (logs.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-700/50 bg-slate-900/50 backdrop-blur-sm overflow-hidden">
      {/* 标题栏 */}
      <div className="px-4 py-3 border-b border-slate-700/50 flex items-center gap-2">
        <Terminal className="w-4 h-4 text-slate-400" />
        <h3 className="text-sm font-semibold text-slate-200">执行日志</h3>
        <span className="ml-auto text-xs text-slate-500 bg-slate-800 px-2 py-0.5 rounded">
          {logs.length} 条记录
        </span>
      </div>

      {/* 日志内容 */}
      <ScrollArea className="h-[200px]" ref={scrollRef}>
        <div className="p-3 space-y-1 font-mono text-xs">
          {logs.map((log, idx) => {
            const config = logConfig[log.type];
            const Icon = config.icon;

            return (
              <div
                key={idx}
                className={cn(
                  'flex items-start gap-2 px-2 py-1.5 rounded-md transition-colors',
                  config.bg
                )}
              >
                <span className="text-slate-500 shrink-0">[{log.time}]</span>
                <Icon className={cn('w-3.5 h-3.5 mt-0.5 shrink-0', config.color)} />
                <span className={cn('break-all', config.color)}>{log.message}</span>
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}
