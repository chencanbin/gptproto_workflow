'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { VIDEO_MODELS } from '@/constants/workflow';
import type { VideoModelId } from '@/types/workflow';
import {
  ChevronDown,
  ChevronUp,
  Cloud,
  Loader2,
  RotateCcw,
  Settings,
  Sparkles,
  Square,
  Upload,
  Play,
  Pause,
  SkipForward,
  Film
} from 'lucide-react';
import { useRef, useState } from 'react';

interface ControlPanelProps {
  videoUrl: string;
  onVideoUrlChange: (url: string) => void;
  scriptPrompt: string;
  onScriptPromptChange: (prompt: string) => void;
  isRunning: boolean;
  isAutoMode: boolean;
  onAutoModeChange: (auto: boolean) => void;
  waitingForContinue: boolean;
  selectedModel: VideoModelId;
  onModelChange: (model: VideoModelId) => void;
  onRun: () => void;
  onStop: () => void;
  onReset: () => void;
  onContinue: () => void;
  onUpload: (file: File) => Promise<string>;
}

export function ControlPanel({
  videoUrl,
  onVideoUrlChange,
  scriptPrompt,
  onScriptPromptChange,
  isRunning,
  isAutoMode,
  onAutoModeChange,
  waitingForContinue,
  selectedModel,
  onModelChange,
  onRun,
  onStop,
  onReset,
  onContinue,
  onUpload,
}: ControlPanelProps) {
  const [isEditingPrompt, setIsEditingPrompt] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 检查文件类型
    if (!file.type.startsWith('video/')) {
      alert('请选择视频文件');
      return;
    }

    // 检查文件大小 (最大 500MB)
    if (file.size > 500 * 1024 * 1024) {
      alert('文件大小不能超过 500MB');
      return;
    }

    setUploading(true);
    setUploadProgress('正在上传到 OSS...');

    try {
      const url = await onUpload(file);
      if (url) {
        onVideoUrlChange(url);
        setUploadProgress('上传成功');
      }
    } catch (error) {
      const err = error as Error;
      setUploadProgress(`上传失败: ${err.message}`);
    } finally {
      setUploading(false);
      // 清除文件输入
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      // 3秒后清除进度提示
      setTimeout(() => setUploadProgress(''), 3000);
    }
  };

  return (
    <div className="rounded-xl border border-slate-700/50 bg-slate-900/50 backdrop-blur-sm overflow-hidden">
      {/* 主控制区 */}
      <div className="p-4">
        <div className="flex items-center gap-4">
          {/* URL输入 */}
          <div className="flex-1 flex gap-2">
            <div className="relative flex-1">
              <Input
                value={videoUrl}
                onChange={(e) => onVideoUrlChange(e.target.value)}
                placeholder="输入视频 URL 或上传视频到 OSS..."
                disabled={isRunning || uploading}
                className={cn(
                  'bg-slate-800/50 border-slate-600/50 text-slate-200 placeholder:text-slate-500',
                  'focus:border-blue-500/50 focus:ring-blue-500/20',
                  'h-11 pr-4'
                )}
              />
              {videoUrl && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  <div className="w-2 h-2 rounded-full bg-emerald-500" />
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={isRunning || uploading}
              className={cn(
                'h-11 px-4 bg-slate-800/50 border-slate-600/50 text-slate-300',
                'hover:bg-slate-700/50 hover:text-slate-100 hover:border-slate-500/50',
                uploading && 'animate-pulse'
              )}
            >
              {uploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <Cloud className="w-4 h-4 ml-1" />
                </>
              ) : (
                <Upload className="w-4 h-4" />
              )}
              <span className="ml-2">{uploading ? '上传中' : '上传'}</span>
            </Button>
          </div>

          {/* Prompt 设置按钮 */}
          <Button
            variant="ghost"
            onClick={() => setIsEditingPrompt(!isEditingPrompt)}
            disabled={isRunning}
            className={cn(
              'h-11 px-4 text-slate-400 hover:text-slate-200 hover:bg-slate-800/50',
              isEditingPrompt && 'text-blue-400 bg-blue-500/10'
            )}
          >
            <Settings className="w-4 h-4" />
            <span className="ml-2">Prompt</span>
            {isEditingPrompt ? (
              <ChevronUp className="w-4 h-4 ml-1" />
            ) : (
              <ChevronDown className="w-4 h-4 ml-1" />
            )}
          </Button>

          {/* 视频模型选择 */}
          <div className="relative">
            <select
              value={selectedModel}
              onChange={(e) => onModelChange(e.target.value as VideoModelId)}
              disabled={isRunning}
              className={cn(
                'h-11 px-3 pr-8 rounded-lg border appearance-none cursor-pointer',
                'bg-slate-800/50 border-slate-600/50 text-slate-300',
                'hover:bg-slate-700/50 hover:border-slate-500/50',
                'focus:outline-none focus:border-blue-500/50',
                'disabled:opacity-50 disabled:cursor-not-allowed',
                'text-sm font-medium'
              )}
            >
              {Object.values(VIDEO_MODELS).map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name}
                </option>
              ))}
            </select>
            <Film className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          </div>

          {/* 自动/手动模式切换 */}
          <button
            onClick={() => onAutoModeChange(!isAutoMode)}
            disabled={isRunning}
            className={cn(
              'h-11 px-4 rounded-lg border flex items-center gap-2 transition-all',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              isAutoMode
                ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-400'
                : 'bg-amber-500/10 border-amber-500/50 text-amber-400'
            )}
          >
            {isAutoMode ? (
              <>
                <Play className="w-4 h-4" />
                <span className="text-sm font-medium">自动</span>
              </>
            ) : (
              <>
                <Pause className="w-4 h-4" />
                <span className="text-sm font-medium">手动</span>
              </>
            )}
          </button>

          {/* 操作按钮 */}
          <div className="flex gap-2">
            {!isRunning ? (
              <Button
                onClick={onRun}
                disabled={!videoUrl.trim() || uploading}
                className={cn(
                  'h-11 px-6 bg-gradient-to-r from-blue-600 to-violet-600',
                  'hover:from-blue-500 hover:to-violet-500',
                  'disabled:from-slate-700 disabled:to-slate-700 disabled:text-slate-500',
                  'shadow-lg shadow-blue-500/25'
                )}
              >
                <Sparkles className="w-4 h-4" />
                <span className="ml-2 font-medium">开始生成</span>
              </Button>
            ) : (
              <Button
                onClick={onStop}
                className={cn(
                  'h-11 px-6 bg-gradient-to-r from-red-600 to-orange-600',
                  'hover:from-red-500 hover:to-orange-500',
                  'shadow-lg shadow-red-500/25'
                )}
              >
                <Square className="w-4 h-4" />
                <span className="ml-2 font-medium">停止</span>
              </Button>
            )}
            <Button
              variant="outline"
              onClick={onReset}
              disabled={isRunning}
              className={cn(
                'h-11 px-4 bg-slate-800/50 border-slate-600/50 text-slate-300',
                'hover:bg-slate-700/50 hover:text-slate-100 hover:border-slate-500/50',
                'disabled:opacity-50'
              )}
            >
              <RotateCcw className="w-4 h-4" />
              <span className="ml-2">重置</span>
            </Button>
          </div>
        </div>

        {/* 上传进度提示 */}
        {uploadProgress && (
          <div className={cn(
            'mt-2 text-sm',
            uploadProgress.includes('失败') ? 'text-red-400' : 'text-emerald-400'
          )}>
            {uploadProgress}
          </div>
        )}

        {/* Prompt 编辑区 */}
        {isEditingPrompt && (
          <div className="mt-4 relative">
            <div className="absolute -top-px left-4 px-2 bg-slate-900 text-xs text-slate-500">
              自定义脚本生成 Prompt (支持随时调整)
            </div>
            <Textarea
              value={scriptPrompt}
              onChange={(e) => onScriptPromptChange(e.target.value)}
              rows={12}
              className={cn(
                'font-mono text-sm bg-slate-800/30 border-slate-600/50 text-slate-300',
                'focus:border-blue-500/50 focus:ring-blue-500/20',
                'placeholder:text-slate-600 resize-none'
              )}
              disabled={isRunning}
            />
            <div className="mt-2 text-xs text-slate-500">
              提示：修改 Prompt 可以调整脚本输出格式和内容。支持 JSON 格式输出，包含角色和分镜信息。
            </div>
          </div>
        )}
      </div>

      {/* 状态指示 */}
      {isRunning && (
        <div className={cn(
          'px-4 py-2 border-t border-slate-700/50',
          waitingForContinue ? 'bg-amber-500/10' : 'bg-blue-500/5'
        )}>
          <div className="flex items-center justify-between">
            <div className={cn(
              'flex items-center gap-2 text-sm',
              waitingForContinue ? 'text-amber-400' : 'text-blue-400'
            )}>
              {waitingForContinue ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>【手动模式】等待继续下一步...</span>
                </>
              ) : (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>工作流正在执行中...</span>
                </>
              )}
            </div>
            {waitingForContinue && (
              <Button
                onClick={onContinue}
                className={cn(
                  'h-8 px-4 bg-gradient-to-r from-amber-600 to-orange-600',
                  'hover:from-amber-500 hover:to-orange-500',
                  'shadow-lg shadow-amber-500/25'
                )}
              >
                <SkipForward className="w-4 h-4" />
                <span className="ml-2 font-medium">继续执行</span>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
