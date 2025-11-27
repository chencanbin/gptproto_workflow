'use client';

import {
  ControlPanel,
  PreviewModal,
  WorkflowCanvas,
  WorkflowLogs,
} from '@/components/workflow';
import { ApiKeyDialog } from '@/components/workflow/ApiKeyDialog';
import { useApiKey } from '@/hooks/useApiKey';
import { useWorkflow } from '@/hooks/useWorkflow';
import { Key } from 'lucide-react';
import { useEffect, useState } from 'react';

export default function WorkflowPage() {
  const {
    isRunning,
    isAutoMode,
    setIsAutoMode,
    waitingForContinue,
    selectedModel,
    setSelectedModel,
    videoUrl,
    setVideoUrl,
    scriptPrompt,
    setScriptPrompt,
    logs,
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    previewContent,
    closePreview,
    runWorkflow,
    stopWorkflow,
    resetWorkflow,
    continueWorkflow,
    handleVideoUpload,
  } = useWorkflow();

  const { apiKey, setApiKey, hasApiKey, isLoaded } = useApiKey();
  const [showApiKeyDialog, setShowApiKeyDialog] = useState(false);

  // 如果没有 API Key，自动弹出设置弹窗
  useEffect(() => {
    if (isLoaded && !hasApiKey) {
      setShowApiKeyDialog(true);
    }
  }, [isLoaded, hasApiKey]);

  // 等待 API Key 加载完成
  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-[#0a0e17] flex items-center justify-center">
        <div className="text-slate-400">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0e17] relative overflow-hidden">
      {/* 背景装饰 */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-blue-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-violet-500/5 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-cyan-500/3 rounded-full blur-3xl" />
      </div>

      {/* 顶部导航栏 */}
      <header className="relative z-10 border-b border-slate-800/50 backdrop-blur-sm bg-slate-900/30">
        <div className=" mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/favicon.png" alt="Logo" className="w-8 h-8 rounded-lg" />
            <h1 className="text-lg font-semibold text-slate-100">GPTProto Video Workflow</h1>
          </div>
          <div className="flex items-center gap-3">
            {/* API Key 设置按钮 */}
            <button
              onClick={() => setShowApiKeyDialog(true)}
              className={`flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                hasApiKey
                  ? 'text-slate-300 hover:text-slate-100 bg-slate-800/50 hover:bg-slate-700/50 border border-slate-600/50 hover:border-slate-500/50'
                  : 'text-amber-300 hover:text-amber-100 bg-amber-900/50 hover:bg-amber-800/50 border border-amber-500/50 hover:border-amber-400/50'
              }`}
            >
              <Key className="w-4 h-4" />
              <span>{hasApiKey ? 'API Key' : '设置 API Key'}</span>
            </button>
            <span className="px-2.5 py-1 text-xs font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-full">
              Beta
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto px-6 py-6 space-y-4">
        {/* Control Panel */}
        <ControlPanel
          videoUrl={videoUrl}
          onVideoUrlChange={setVideoUrl}
          scriptPrompt={scriptPrompt}
          onScriptPromptChange={setScriptPrompt}
          isRunning={isRunning}
          isAutoMode={isAutoMode}
          onAutoModeChange={setIsAutoMode}
          waitingForContinue={waitingForContinue}
          selectedModel={selectedModel}
          onModelChange={setSelectedModel}
          onRun={runWorkflow}
          onStop={stopWorkflow}
          onReset={resetWorkflow}
          onContinue={continueWorkflow}
          onUpload={handleVideoUpload}
        />

        {/* Workflow Canvas */}
        <WorkflowCanvas
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
        />

        {/* Logs */}
        <WorkflowLogs logs={logs} />
      </main>

      {/* Preview Modal */}
      <PreviewModal content={previewContent} onClose={closePreview} />

      {/* API Key Dialog */}
      <ApiKeyDialog
        isOpen={showApiKeyDialog}
        onClose={() => setShowApiKeyDialog(false)}
        apiKey={apiKey}
        onSave={setApiKey}
      />
    </div>
  );
}
