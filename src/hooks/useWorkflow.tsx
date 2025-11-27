'use client';

import { useState, useCallback, useRef } from 'react';
import { Node, Edge, applyNodeChanges, applyEdgeChanges, NodeChange, EdgeChange } from 'reactflow';
import { Video, FileText, CheckCircle, Users, Image, Film } from 'lucide-react';
import type {
  WorkflowStage,
  VideoItem,
  WorkflowLog,
  NodeStatus,
  WorkflowNodeData,
  ImageNodeData,
  VideoNodeData,
  MergeNodeData,
  PreviewContent,
  CharacterItem,
  SceneItem,
  ScriptResult,
  CharacterNodeData,
  VideoModelId,
} from '@/types/workflow';
import {
  DEFAULT_SCRIPT_PROMPT,
  DEFAULT_VIDEO_MODEL,
  MAX_RETRIES,
  RETRY_DELAY,
  VIDEO_MODELS,
} from '@/constants/workflow';
import {
  generateScriptAPI,
  textToImageAPI,
  imageToEditAPI,
  parseScriptResult,
  formatTime,
  uploadToOSS,
  uploadVideoToOSS,
  submitVideoTaskAPI,
  pollVideoResultAPI,
  pollImageResultAPI,
  mergeVideosAPI,
} from '@/services/api';

type AnyNodeData = WorkflowNodeData | ImageNodeData | VideoNodeData | MergeNodeData | CharacterNodeData;

// 初始节点 - 清晰的左右流程布局
// 布局说明：
// - 第1列 (x=50): 输入
// - 第2列 (x=250): 脚本分析
// - 第3列 (x=450): 角色参考图(上) + 分镜图片(下)
// - 第4列 (x=650): 视频生成
// - 第5列 (x=850): 完成
const createInitialNodes = (): Node<AnyNodeData>[] => [
  {
    id: 'input',
    type: 'workflowNode',
    position: { x: 50, y: 200 },
    data: {
      label: '输入视频',
      icon: <Video className="w-5 h-5" />,
      description: '上传或输入URL',
      status: 'pending',
      nodeType: 'main',
    } as WorkflowNodeData,
  },
  {
    id: 'script',
    type: 'workflowNode',
    position: { x: 250, y: 200 },
    data: {
      label: '分析脚本',
      icon: <FileText className="w-5 h-5" />,
      description: '生成分镜提示词',
      status: 'pending',
      nodeType: 'main',
    } as WorkflowNodeData,
  },
  {
    id: 'characters',
    type: 'workflowNode',
    position: { x: 450, y: 100 },
    data: {
      label: '角色参考图',
      icon: <Users className="w-5 h-5" />,
      description: '生成角色参考',
      status: 'pending',
      nodeType: 'main',
    } as WorkflowNodeData,
  },
  {
    id: 'scenes',
    type: 'workflowNode',
    position: { x: 450, y: 300 },
    data: {
      label: '分镜图片',
      icon: <Image className="w-5 h-5" />,
      description: '生成分镜图',
      status: 'pending',
      nodeType: 'main',
    } as WorkflowNodeData,
  },
  {
    id: 'videos',
    type: 'workflowNode',
    position: { x: 650, y: 200 },
    data: {
      label: '生成视频',
      icon: <Film className="w-5 h-5" />,
      description: '首尾帧生成视频',
      status: 'pending',
      nodeType: 'main',
    } as WorkflowNodeData,
  },
  {
    id: 'output',
    type: 'workflowNode',
    position: { x: 850, y: 200 },
    data: {
      label: '完成',
      icon: <CheckCircle className="w-5 h-5" />,
      description: '工作流完成',
      status: 'pending',
      nodeType: 'main',
    } as WorkflowNodeData,
  },
];

// 初始边
const createInitialEdges = (): Edge[] => [
  {
    id: 'e-input-script',
    source: 'input',
    target: 'script',
    type: 'smoothstep',
    animated: false,
    style: { stroke: '#475569', strokeWidth: 2 },
  },
  {
    id: 'e-script-characters',
    source: 'script',
    target: 'characters',
    type: 'smoothstep',
    animated: false,
    style: { stroke: '#475569', strokeWidth: 2 },
  },
  {
    id: 'e-script-scenes',
    source: 'script',
    target: 'scenes',
    type: 'smoothstep',
    animated: false,
    style: { stroke: '#475569', strokeWidth: 2 },
  },
  {
    id: 'e-characters-videos',
    source: 'characters',
    target: 'videos',
    type: 'smoothstep',
    animated: false,
    style: { stroke: '#475569', strokeWidth: 2 },
  },
  {
    id: 'e-scenes-videos',
    source: 'scenes',
    target: 'videos',
    type: 'smoothstep',
    animated: false,
    style: { stroke: '#475569', strokeWidth: 2 },
  },
  {
    id: 'e-videos-output',
    source: 'videos',
    target: 'output',
    type: 'smoothstep',
    animated: false,
    style: { stroke: '#475569', strokeWidth: 2 },
  },
];

export function useWorkflow() {
  // 工作流状态
  const [stage, setStage] = useState<WorkflowStage>('idle');
  const [isRunning, setIsRunning] = useState(false);
  const [isAutoMode, setIsAutoMode] = useState(true); // 自动/手动模式
  const [waitingForContinue, setWaitingForContinue] = useState(false); // 等待用户继续
  const [selectedModel, setSelectedModel] = useState<VideoModelId>(DEFAULT_VIDEO_MODEL); // 选中的视频模型

  // 输入状态
  const [videoUrl, setVideoUrl] = useState('');
  const [scriptPrompt, setScriptPrompt] = useState(DEFAULT_SCRIPT_PROMPT);

  // 结果状态
  const [scriptResult, setScriptResult] = useState('');
  const [characters, setCharacters] = useState<CharacterItem[]>([]);
  const [scenes, setScenes] = useState<SceneItem[]>([]);
  const [videoItems, setVideoItems] = useState<VideoItem[]>([]);
  const [mergedVideoUrl, setMergedVideoUrl] = useState<string | null>(null);

  // React Flow 状态
  const [nodes, setNodes] = useState<Node<AnyNodeData>[]>(createInitialNodes);
  const [edges, setEdges] = useState<Edge[]>(createInitialEdges);

  // 预览状态
  const [previewContent, setPreviewContent] = useState<PreviewContent | null>(null);

  // 日志
  const [logs, setLogs] = useState<WorkflowLog[]>([]);

  // 控制引用
  const pollingRef = useRef<Record<string, boolean>>({});
  const abortRef = useRef(false);
  const continueResolveRef = useRef<(() => void) | null>(null); // 手动模式继续的 Promise resolve
  const scenesRef = useRef<SceneItem[]>([]); // 保存最新的 scenes 状态

  // 同步更新 scenesRef
  scenesRef.current = scenes;

  // 预览处理函数
  const handlePreview = useCallback((content: PreviewContent) => {
    setPreviewContent(content);
  }, []);

  const closePreview = useCallback(() => {
    setPreviewContent(null);
  }, []);

  // 添加日志
  const addLog = useCallback((type: WorkflowLog['type'], msg: string) => {
    setLogs((prev) => [...prev, { time: formatTime(), type, message: msg }]);
  }, []);

  // 保存编辑后的脚本 - 重新解析并更新角色和场景
  const handleSaveScript = useCallback((newText: string) => {
    try {
      const parsed = parseScriptResult(newText);
      if (parsed.scenes.length === 0) {
        addLog('warning', '编辑后的脚本未能解析出分镜，保留原数据');
        return;
      }

      // 更新脚本结果
      setScriptResult(newText);
      setCharacters(parsed.characters);
      setScenes(parsed.scenes);

      // 更新脚本节点 - 保持编辑功能
      setNodes((nds) =>
        nds.map((node) => {
          if (node.id === 'script') {
            const currentData = node.data as WorkflowNodeData;
            return {
              ...node,
              data: {
                ...currentData,
                description: `${parsed.scenes.length} 个分镜`,
                previewData: {
                  type: 'text' as const,
                  text: newText,
                  title: '脚本分析结果',
                  editable: true,
                  onSaveText: (text: string) => handleSaveScript(text),
                },
              },
            };
          }
          return node;
        })
      );

      addLog('success', `脚本已更新，解析出 ${parsed.characters.length} 个角色，${parsed.scenes.length} 个分镜`);
    } catch (error) {
      const err = error as Error;
      addLog('error', `脚本解析失败: ${err.message}`);
    }
  }, [addLog]);

  // 延迟函数
  const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  // 手动模式：等待用户继续
  const waitForContinue = useCallback(async (stageName: string) => {
    if (isAutoMode) return; // 自动模式直接跳过

    addLog('info', `【手动模式】${stageName}完成，等待继续...`);
    setWaitingForContinue(true);

    return new Promise<void>((resolve) => {
      continueResolveRef.current = resolve;
    });
  }, [isAutoMode, addLog]);

  // 手动模式：继续执行
  const continueWorkflow = useCallback(() => {
    if (continueResolveRef.current) {
      setWaitingForContinue(false);
      addLog('info', '继续执行...');
      continueResolveRef.current();
      continueResolveRef.current = null;
    }
  }, [addLog]);

  // 更新边的动画状态
  const updateEdgeAnimation = useCallback(
    (targetNodeId: string, animated: boolean) => {
      setEdges((eds) =>
        eds.map((edge) => {
          if (edge.target === targetNodeId) {
            return {
              ...edge,
              animated,
              style: animated
                ? { stroke: '#3b82f6', strokeWidth: 2.5 }
                : { stroke: '#475569', strokeWidth: 2 },
            };
          }
          return edge;
        })
      );
    },
    []
  );

  // 批量重新生成 refs
  const batchRegenerateCharactersRef = useRef<(() => void) | null>(null);
  const batchRegenerateScenesRef = useRef<(() => void) | null>(null);
  // 重试合并视频 ref
  const retryMergeVideosRef = useRef<(() => void) | null>(null);

  // 更新节点状态
  const updateNodeStatus = useCallback(
    (nodeId: string, status: NodeStatus, description?: string) => {
      setNodes((nds) =>
        nds.map((node) => {
          if (node.id === nodeId) {
            const currentData = node.data as WorkflowNodeData;

            // 为 characters 和 scenes 主节点添加批量重新生成回调
            let onBatchRegenerate: (() => void) | undefined = undefined;
            if (status === 'success') {
              if (nodeId === 'characters') {
                onBatchRegenerate = () => batchRegenerateCharactersRef.current?.();
              } else if (nodeId === 'scenes') {
                onBatchRegenerate = () => batchRegenerateScenesRef.current?.();
              }
            }

            return {
              ...node,
              data: {
                ...currentData,
                status,
                description: description ?? currentData.description,
                onBatchRegenerate,
              } as WorkflowNodeData,
            };
          }
          return node;
        })
      );
      updateEdgeAnimation(nodeId, status === 'running');
    },
    [updateEdgeAnimation]
  );

  // 清除动态节点
  const clearDynamicNodes = useCallback(() => {
    setNodes((nds) =>
      nds.filter((node) =>
        !node.id.startsWith('char-') &&
        !node.id.startsWith('scene-') &&
        !node.id.startsWith('vid-') &&
        node.id !== 'merge'
      )
    );
    setEdges((eds) =>
      eds.filter(
        (edge) =>
          !edge.source.startsWith('char-') &&
          !edge.source.startsWith('scene-') &&
          !edge.source.startsWith('vid-') &&
          !edge.target.startsWith('char-') &&
          !edge.target.startsWith('scene-') &&
          !edge.target.startsWith('vid-') &&
          edge.source !== 'merge' &&
          edge.target !== 'merge'
      )
    );
  }, []);

  // 自动重新布局所有节点
  const relayoutNodes = useCallback(() => {
    setNodes((nds) => {
      // 获取各类节点
      const charNodes = nds.filter((n) => n.id.startsWith('char-'));
      const sceneNodes = nds.filter((n) => n.id.startsWith('scene-'));
      const videoNodes = nds.filter((n) => n.id.startsWith('vid-'));

      // 计算主流程节点位置（根据子节点数量调整）
      const charCount = charNodes.length;
      const sceneCount = sceneNodes.length;
      const videoCount = videoNodes.length;

      // 计算画布需要的总宽度
      const charWidth = charCount > 0 ? charCount * 150 : 0;
      const sceneWidth = sceneCount > 0 ? sceneCount * 160 : 0;
      const videoWidth = videoCount > 0 ? videoCount * 160 : 0;
      const maxSubNodeWidth = Math.max(charWidth, sceneWidth, videoWidth);

      // 主节点位置
      const mainPositions: Record<string, { x: number; y: number }> = {
        input: { x: 50, y: 200 },
        script: { x: 250, y: 200 },
        characters: { x: 450, y: 100 },
        scenes: { x: 450, y: 300 },
        videos: { x: 450 + Math.max(200, maxSubNodeWidth + 50), y: 200 },
        output: { x: 450 + Math.max(200, maxSubNodeWidth + 50) + 200, y: 200 },
      };

      // 角色子节点位置 - 紧跟在 characters 节点右侧
      const charBaseX = 620;
      const charBaseY = 50;
      const charSpacing = 150;

      // 分镜子节点位置 - 紧跟在 scenes 节点右侧
      const sceneBaseX = 620;
      const sceneBaseY = 350;
      const sceneSpacing = 160;

      // 视频子节点位置 - 紧跟在 videos 节点右侧
      const videoBaseX = mainPositions.videos.x + 170;
      const videoBaseY = 200;
      const videoSpacing = 160;

      return nds.map((node) => {
        // 主节点重定位
        if (mainPositions[node.id]) {
          return {
            ...node,
            position: mainPositions[node.id],
          };
        }

        // 角色子节点重定位
        if (node.id.startsWith('char-')) {
          const index = parseInt(node.id.replace('char-', ''));
          return {
            ...node,
            position: { x: charBaseX + index * charSpacing, y: charBaseY },
          };
        }

        // 分镜子节点重定位
        if (node.id.startsWith('scene-')) {
          const index = parseInt(node.id.replace('scene-', ''));
          return {
            ...node,
            position: { x: sceneBaseX + index * sceneSpacing, y: sceneBaseY },
          };
        }

        // 视频子节点重定位
        if (node.id.startsWith('vid-')) {
          const index = parseInt(node.id.replace('vid-', ''));
          return {
            ...node,
            position: { x: videoBaseX + index * videoSpacing, y: videoBaseY },
          };
        }

        return node;
      });
    });
  }, []);

  // 添加角色节点 - 使用 ref 来避免循环依赖
  const regenerateCharacterRef = useRef<((index: number, newPrompt?: string) => void) | undefined>(undefined);
  const regenerateSceneRef = useRef<((index: number, newPrompt?: string) => void) | undefined>(undefined);
  const regenerateVideoRef = useRef<((index: number, newPrompt?: string) => void) | undefined>(undefined);
  const regenerateVideoWithModelRef = useRef<((index: number, modelId: VideoModelId) => void) | undefined>(undefined);

  const addCharacterNode = useCallback((char: CharacterItem, index: number, total: number) => {
    const nodeId = `char-${index}`;
    // 横向排列在 characters 节点右侧（上方区域）
    const baseX = 620;
    const baseY = 50;
    const spacing = 150; // 横向间距

    const x = baseX + index * spacing;
    const y = baseY;

    const newNode: Node<CharacterNodeData> = {
      id: nodeId,
      type: 'characterNode',
      position: { x, y },
      data: {
        label: char.name,
        characterName: char.name,
        description: char.description,
        prompt: char.imagePrompt,
        status: char.status === 'generating' ? 'running' : char.status === 'done' ? 'success' : char.status === 'error' ? 'error' : 'pending',
        imageUrl: char.imageUrl || char.ossUrl,
        error: char.error,
        onPreview: handlePreview,
        onRegenerate: () => regenerateCharacterRef.current?.(index),
        onEditPrompt: (newPrompt: string) => regenerateCharacterRef.current?.(index, newPrompt),
      },
    };

    setNodes((nds) => {
      const existing = nds.find((n) => n.id === nodeId);
      if (existing) {
        return nds.map((n) => (n.id === nodeId ? newNode : n));
      }
      return [...nds, newNode];
    });

    // 添加边: characters -> char-node
    const edgeId = `e-characters-${nodeId}`;
    setEdges((eds) => {
      const existing = eds.find((e) => e.id === edgeId);
      if (!existing) {
        return [...eds, {
          id: edgeId,
          source: 'characters',
          target: nodeId,
          type: 'smoothstep',
          animated: char.status === 'generating',
          style: { stroke: char.status === 'generating' ? '#8b5cf6' : '#475569', strokeWidth: 2 },
        }];
      }
      return eds.map((e) => e.id === edgeId ? {
        ...e,
        animated: char.status === 'generating',
        style: { stroke: char.status === 'generating' ? '#8b5cf6' : '#475569', strokeWidth: 2 },
      } : e);
    });
  }, [handlePreview]);

  // 添加分镜节点 - 横向排列（下方区域）
  const addSceneNode = useCallback((scene: SceneItem, index: number, total: number) => {
    const nodeId = `scene-${index}`;
    // 横向排列在 scenes 节点右侧
    const baseX = 620;
    const baseY = 350;
    const spacing = 160; // 横向间距

    const x = baseX + index * spacing;
    const y = baseY;

    const newNode: Node<ImageNodeData> = {
      id: nodeId,
      type: 'sceneNode',
      position: { x, y },
      data: {
        label: `分镜 ${scene.id}`,
        prompt: scene.imagePrompt,
        status: scene.imageStatus === 'generating' ? 'running' : scene.imageStatus === 'done' ? 'success' : scene.imageStatus === 'error' ? 'error' : 'pending',
        imageUrl: scene.imageUrl || scene.ossUrl,
        error: scene.error,
        onPreview: handlePreview,
        onRegenerate: () => regenerateSceneRef.current?.(index),
        onEditPrompt: (newPrompt: string) => regenerateSceneRef.current?.(index, newPrompt),
      },
    };

    setNodes((nds) => {
      const existing = nds.find((n) => n.id === nodeId);
      if (existing) {
        return nds.map((n) => (n.id === nodeId ? newNode : n));
      }
      return [...nds, newNode];
    });

    // 添加边: scenes -> scene-node
    const edgeId = `e-scenes-${nodeId}`;
    setEdges((eds) => {
      const existing = eds.find((e) => e.id === edgeId);
      if (!existing) {
        return [...eds, {
          id: edgeId,
          source: 'scenes',
          target: nodeId,
          type: 'smoothstep',
          animated: scene.imageStatus === 'generating',
          style: { stroke: scene.imageStatus === 'generating' ? '#06b6d4' : '#475569', strokeWidth: 2 },
        }];
      }
      return eds.map((e) => e.id === edgeId ? {
        ...e,
        animated: scene.imageStatus === 'generating',
        style: { stroke: scene.imageStatus === 'generating' ? '#06b6d4' : '#475569', strokeWidth: 2 },
      } : e);
    });
  }, [handlePreview]);

  // 添加视频节点 - 横向排列（在分镜图片节点下面）
  const addVideoNode = useCallback((video: VideoItem, index: number, total: number) => {
    const nodeId = `vid-${index}`;
    // 横向排列在 videos 节点右侧
    const baseX = 820;
    const baseY = 200; // 与 videos 主节点同高
    const spacing = 160; // 横向间距

    const x = baseX + index * spacing;
    const y = baseY;

    const statusMap: Record<VideoItem['status'], NodeStatus> = {
      pending: 'pending',
      submitting: 'running',
      polling: 'running',
      done: 'success',
      error: 'error',
    };

    const newNode: Node<VideoNodeData> = {
      id: nodeId,
      type: 'videoNode',
      position: { x, y },
      data: {
        label: `视频 ${index + 1}`,
        prompt: video.prompt,
        status: statusMap[video.status],
        videoUrl: video.videoUrl,
        error: video.error,
        currentModel: video.model || selectedModel,
        onPreview: handlePreview,
        onRegenerate: () => regenerateVideoRef.current?.(index),
        onEditPrompt: (newPrompt: string) => regenerateVideoRef.current?.(index, newPrompt),
        onRegenerateWithModel: (modelId: VideoModelId) => regenerateVideoWithModelRef.current?.(index, modelId),
      },
    };

    setNodes((nds) => {
      const existing = nds.find((n) => n.id === nodeId);
      if (existing) {
        return nds.map((n) => (n.id === nodeId ? newNode : n));
      }
      return [...nds, newNode];
    });

    // 添加边: videos -> vid-node
    const edgeId = `e-videos-${nodeId}`;
    setEdges((eds) => {
      const existing = eds.find((e) => e.id === edgeId);
      if (!existing) {
        return [...eds, {
          id: edgeId,
          source: 'videos',
          target: nodeId,
          type: 'smoothstep',
          animated: video.status === 'submitting' || video.status === 'polling',
          style: { stroke: (video.status === 'submitting' || video.status === 'polling') ? '#f59e0b' : '#475569', strokeWidth: 2 },
        }];
      }
      return eds.map((e) => e.id === edgeId ? {
        ...e,
        animated: video.status === 'submitting' || video.status === 'polling',
        style: { stroke: (video.status === 'submitting' || video.status === 'polling') ? '#f59e0b' : '#475569', strokeWidth: 2 },
      } : e);
    });
  }, [handlePreview]);

  // 更新完成节点为视频展示节点
  const updateOutputNodeWithVideo = useCallback((videoUrl: string) => {
    setNodes((nds) =>
      nds.map((node) => {
        if (node.id === 'output') {
          return {
            ...node,
            type: 'videoNode',
            data: {
              label: '合并视频',
              status: 'success' as NodeStatus,
              videoUrl,
              isMergedVideo: true,  // 标记为合并视频，显示下载按钮
              onPreview: handlePreview,
              onRegenerate: () => retryMergeVideosRef.current?.(),
            } as VideoNodeData,
          };
        }
        return node;
      })
    );
  }, [handlePreview]);

  // 生成单张图片 (文生图)
  const generateTextToImage = async (
    prompt: string,
    aspectRatio: string = '1:1'
  ): Promise<string> => {
    const { imageUrl, taskId } = await textToImageAPI(prompt, aspectRatio);

    if (taskId) {
      // 异步模式，需要轮询
      const result = await pollImageResultAPI(taskId, () => !abortRef.current);
      if (result.imageUrl) return result.imageUrl;
      throw new Error(result.error || '图片生成失败');
    }

    return imageUrl;
  };

  // 生成单张图片 (图生图)
  const generateImageToEdit = async (
    imageUrls: string[],
    prompt: string,
    aspectRatio: string = '16:9'
  ): Promise<string> => {
    const { imageUrl, taskId } = await imageToEditAPI(imageUrls, prompt, aspectRatio);

    if (taskId) {
      // 异步模式，需要轮询
      const result = await pollImageResultAPI(taskId, () => !abortRef.current);
      if (result.imageUrl) return result.imageUrl;
      throw new Error(result.error || '图片生成失败');
    }

    return imageUrl;
  };

  // 上传视频到OSS
  const handleVideoUpload = useCallback(async (file: File): Promise<string> => {
    addLog('info', '正在上传视频到OSS...');
    try {
      const url = await uploadVideoToOSS(file);
      addLog('success', '视频上传成功');
      return url;
    } catch (error) {
      const err = error as Error;
      addLog('error', `视频上传失败: ${err.message}`);
      throw error;
    }
  }, [addLog]);

  // 生成脚本
  const generateScript = async (): Promise<ScriptResult | null> => {
    addLog('info', '开始分析视频，生成脚本...');
    setStage('script');
    updateNodeStatus('script', 'running', '正在分析视频...');

    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      if (abortRef.current) return null;

      try {
        if (attempt > 1) {
          addLog('info', `第 ${attempt} 次重试分析...`);
          updateNodeStatus('script', 'running', `重试中 (${attempt}/${MAX_RETRIES})`);
        }

        const textContent = await generateScriptAPI(videoUrl, scriptPrompt);
        setScriptResult(textContent);

        const parsed = parseScriptResult(textContent);
        if (parsed.scenes.length === 0) {
          lastError = new Error('未能解析出分镜提示词');
          addLog('warning', `第 ${attempt} 次尝试: 未能解析出分镜提示词`);
          if (attempt < MAX_RETRIES) {
            await delay(RETRY_DELAY);
            continue;
          }
        } else {
          setCharacters(parsed.characters);
          setScenes(parsed.scenes);

          addLog('success', `脚本生成完成，解析出 ${parsed.characters.length} 个角色，${parsed.scenes.length} 个分镜`);

          // 更新脚本节点，添加预览功能
          setNodes((nds) =>
            nds.map((node) => {
              if (node.id === 'script') {
                return {
                  ...node,
                  data: {
                    ...node.data,
                    status: 'success' as NodeStatus,
                    description: `${parsed.scenes.length} 个分镜`,
                    onPreview: handlePreview,
                    previewData: {
                      type: 'text' as const,
                      text: textContent,
                      title: '脚本分析结果',
                      editable: true,
                      onSaveText: handleSaveScript,
                    },
                  },
                };
              }
              return node;
            })
          );
          updateEdgeAnimation('script', false);

          return parsed;
        }
      } catch (error: unknown) {
        const err = error as Error;
        lastError = err;
        addLog('warning', `第 ${attempt} 次尝试失败: ${err.message}`);

        if (attempt < MAX_RETRIES) {
          await delay(RETRY_DELAY);
        }
      }
    }

    addLog('error', `脚本生成失败 (已重试 ${MAX_RETRIES} 次): ${lastError?.message}`);
    updateNodeStatus('script', 'error', lastError?.message || '生成失败');
    return null;
  };

  // 生成角色参考图 - 并行请求所有角色
  const generateCharacterImages = async (chars: CharacterItem[]): Promise<CharacterItem[]> => {
    if (chars.length === 0) {
      addLog('info', '没有角色需要生成参考图');
      updateNodeStatus('characters', 'success', '无角色');
      return [];
    }

    addLog('info', `开始并行生成 ${chars.length} 个角色参考图`);
    setStage('characters');
    updateNodeStatus('characters', 'running', '生成角色参考图...');

    // 先添加所有角色节点并设置为 generating 状态
    const updatingChars = chars.map((char) => ({
      ...char,
      status: 'generating' as const,
    }));
    setCharacters(updatingChars);
    updatingChars.forEach((char, i) => {
      addCharacterNode(char, i, chars.length);
    });

    // 并行生成所有角色图片
    const generateSingleCharacter = async (char: CharacterItem, index: number): Promise<CharacterItem> => {
      if (abortRef.current) {
        return { ...char, status: 'error' as const, error: '已取消' };
      }

      addLog('info', `生成角色 ${char.name} 的参考图...`);

      try {
        // 使用文生图生成角色参考图
        const imageUrl = await generateTextToImage(char.imagePrompt, '1:1');
        const ossUrl = await uploadToOSS(imageUrl, `char-${index}.png`);

        const updatedChar = { ...char, status: 'done' as const, imageUrl, ossUrl };

        // 更新单个角色状态和节点
        setCharacters((prev) => {
          const newChars = [...prev];
          newChars[index] = updatedChar;
          return newChars;
        });
        addCharacterNode(updatedChar, index, chars.length);

        addLog('success', `角色 ${char.name} 参考图生成完成`);
        return updatedChar;
      } catch (error) {
        const err = error as Error;
        const errorChar = { ...char, status: 'error' as const, error: err.message };

        // 更新单个角色状态和节点
        setCharacters((prev) => {
          const newChars = [...prev];
          newChars[index] = errorChar;
          return newChars;
        });
        addCharacterNode(errorChar, index, chars.length);

        addLog('error', `角色 ${char.name} 参考图生成失败: ${err.message}`);
        return errorChar;
      }
    };

    // 使用 Promise.all 并行执行所有请求
    const results = await Promise.all(
      chars.map((char, index) => generateSingleCharacter(char, index))
    );

    const successCount = results.filter((c) => c.status === 'done').length;
    updateNodeStatus('characters', successCount > 0 ? 'success' : 'error', `${successCount}/${chars.length} 完成`);

    return results.filter((c) => c.status === 'done');
  };

  // 生成分镜图片 - 并行请求所有图片
  const generateSceneImages = async (
    sceneList: SceneItem[],
    characterImages: CharacterItem[]
  ): Promise<SceneItem[]> => {
    addLog('info', `开始并行生成 ${sceneList.length} 张分镜图`);
    setStage('images');
    updateNodeStatus('scenes', 'running', '生成分镜图...');

    const charImageUrls = characterImages
      .filter((c) => c.ossUrl)
      .map((c) => c.ossUrl!);

    // 先添加所有分镜节点并设置为 generating 状态
    const updatingScenes = sceneList.map((scene) => ({
      ...scene,
      imageStatus: 'generating' as const,
    }));
    setScenes(updatingScenes);
    updatingScenes.forEach((scene, i) => {
      addSceneNode(scene, i, sceneList.length);
    });

    // 并行生成所有图片
    const generateSingleScene = async (scene: SceneItem, index: number): Promise<SceneItem> => {
      if (abortRef.current) {
        return { ...scene, imageStatus: 'error' as const, error: '已取消' };
      }

      addLog('info', `生成分镜 ${scene.id}...`);

      try {
        let imageUrl: string;

        // 如果有角色参考图，使用图生图；否则使用文生图
        if (charImageUrls.length > 0) {
          imageUrl = await generateImageToEdit(charImageUrls, scene.imagePrompt, '16:9');
        } else {
          imageUrl = await generateTextToImage(scene.imagePrompt, '16:9');
        }

        const ossUrl = await uploadToOSS(imageUrl, `scene-${index}.png`);

        const updatedScene = { ...scene, imageStatus: 'done' as const, imageUrl, ossUrl };

        // 更新单个场景状态和节点
        setScenes((prev) => {
          const newScenes = [...prev];
          newScenes[index] = updatedScene;
          return newScenes;
        });
        addSceneNode(updatedScene, index, sceneList.length);

        addLog('success', `分镜 ${scene.id} 生成完成`);
        return updatedScene;
      } catch (error) {
        const err = error as Error;
        const errorScene = { ...scene, imageStatus: 'error' as const, error: err.message };

        // 更新单个场景状态和节点
        setScenes((prev) => {
          const newScenes = [...prev];
          newScenes[index] = errorScene;
          return newScenes;
        });
        addSceneNode(errorScene, index, sceneList.length);

        addLog('error', `分镜 ${scene.id} 生成失败: ${err.message}`);
        return errorScene;
      }
    };

    // 使用 Promise.all 并行执行所有请求
    const results = await Promise.all(
      sceneList.map((scene, index) => generateSingleScene(scene, index))
    );

    const successCount = results.filter((s) => s.imageStatus === 'done').length;
    updateNodeStatus('scenes', successCount >= 2 ? 'success' : 'error', `${successCount}/${sceneList.length} 完成`);

    return results.filter((s) => s.imageStatus === 'done');
  };

  // 重新生成单张分镜图
  const regenerateSceneImage = useCallback(async (sceneIndex: number, newPrompt?: string) => {
    const scene = scenes[sceneIndex];
    if (!scene) return;

    addLog('info', `重新生成分镜 ${scene.id}...`);

    const charImageUrls = characters
      .filter((c) => c.ossUrl)
      .map((c) => c.ossUrl!);

    try {
      const updatingScene = {
        ...scene,
        imageStatus: 'generating' as const,
        imagePrompt: newPrompt || scene.imagePrompt
      };
      setScenes((prev) => {
        const newScenes = [...prev];
        newScenes[sceneIndex] = updatingScene;
        return newScenes;
      });
      // 更新节点状态
      addSceneNode(updatingScene, sceneIndex, scenes.length);

      const prompt = newPrompt || scene.imagePrompt;
      let imageUrl: string;

      if (charImageUrls.length > 0) {
        imageUrl = await generateImageToEdit(charImageUrls, prompt, '16:9');
      } else {
        imageUrl = await generateTextToImage(prompt, '16:9');
      }

      const ossUrl = await uploadToOSS(imageUrl, `scene-${sceneIndex}-${Date.now()}.png`);

      const updatedScene = {
        ...scene,
        imageStatus: 'done' as const,
        imageUrl,
        ossUrl,
        imagePrompt: prompt,
        error: undefined
      };
      setScenes((prev) => {
        const newScenes = [...prev];
        newScenes[sceneIndex] = updatedScene;
        return newScenes;
      });
      // 更新节点显示
      addSceneNode(updatedScene, sceneIndex, scenes.length);

      addLog('success', `分镜 ${scene.id} 重新生成完成`);
    } catch (error) {
      const err = error as Error;
      const errorScene = { ...scene, imageStatus: 'error' as const, error: err.message };
      setScenes((prev) => {
        const newScenes = [...prev];
        newScenes[sceneIndex] = errorScene;
        return newScenes;
      });
      // 更新节点错误状态
      addSceneNode(errorScene, sceneIndex, scenes.length);
      addLog('error', `分镜 ${scene.id} 重新生成失败: ${err.message}`);
    }
  }, [scenes, characters, addLog, addSceneNode]);

  // 重新生成角色参考图
  const regenerateCharacterImage = useCallback(async (charIndex: number, newPrompt?: string) => {
    const char = characters[charIndex];
    if (!char) return;

    addLog('info', `重新生成角色 ${char.name} 的参考图...`);

    try {
      const updatingChar = {
        ...char,
        status: 'generating' as const,
        imagePrompt: newPrompt || char.imagePrompt
      };
      setCharacters((prev) => {
        const newChars = [...prev];
        newChars[charIndex] = updatingChar;
        return newChars;
      });
      // 更新节点状态
      addCharacterNode(updatingChar, charIndex, characters.length);

      const prompt = newPrompt || char.imagePrompt;
      const imageUrl = await generateTextToImage(prompt, '1:1');
      const ossUrl = await uploadToOSS(imageUrl, `char-${charIndex}-${Date.now()}.png`);

      const updatedChar = {
        ...char,
        status: 'done' as const,
        imageUrl,
        ossUrl,
        imagePrompt: prompt,
        error: undefined
      };
      setCharacters((prev) => {
        const newChars = [...prev];
        newChars[charIndex] = updatedChar;
        return newChars;
      });
      // 更新节点显示
      addCharacterNode(updatedChar, charIndex, characters.length);

      addLog('success', `角色 ${char.name} 参考图重新生成完成`);
    } catch (error) {
      const err = error as Error;
      const errorChar = { ...char, status: 'error' as const, error: err.message };
      setCharacters((prev) => {
        const newChars = [...prev];
        newChars[charIndex] = errorChar;
        return newChars;
      });
      // 更新节点错误状态
      addCharacterNode(errorChar, charIndex, characters.length);
      addLog('error', `角色 ${char.name} 参考图重新生成失败: ${err.message}`);
    }
  }, [characters, addLog, addCharacterNode]);

  // 设置 ref 以供节点使用
  regenerateCharacterRef.current = regenerateCharacterImage;
  regenerateSceneRef.current = regenerateSceneImage;

  // 重新生成单个视频
  const regenerateVideo = useCallback(async (videoIndex: number, newPrompt?: string) => {
    const video = videoItems[videoIndex];
    if (!video) return;

    addLog('info', `重新生成视频 ${video.id}...`);

    try {
      const updatingVideo: VideoItem = {
        ...video,
        status: 'submitting',
        prompt: newPrompt || video.prompt,
        videoUrl: undefined,
        error: undefined,
      };
      setVideoItems((prev) => {
        const newVideos = [...prev];
        newVideos[videoIndex] = updatingVideo;
        return newVideos;
      });
      addVideoNode(updatingVideo, videoIndex, videoItems.length);

      const { taskId, error: submitError } = await submitVideoTaskAPI(updatingVideo, selectedModel);

      if (!taskId) {
        throw new Error(submitError || '提交失败');
      }

      const pollingVideo: VideoItem = { ...updatingVideo, status: 'polling', taskId };
      setVideoItems((prev) => {
        const newVideos = [...prev];
        newVideos[videoIndex] = pollingVideo;
        return newVideos;
      });
      addVideoNode(pollingVideo, videoIndex, videoItems.length);

      pollingRef.current[taskId] = true;
      const { videoUrl, error: pollError } = await pollVideoResultAPI(
        taskId,
        () => pollingRef.current[taskId] && !abortRef.current
      );
      delete pollingRef.current[taskId];

      if (!videoUrl) {
        throw new Error(pollError || '视频生成失败');
      }

      const updatedVideo: VideoItem = { ...updatingVideo, status: 'done', taskId, videoUrl };
      setVideoItems((prev) => {
        const newVideos = [...prev];
        newVideos[videoIndex] = updatedVideo;
        return newVideos;
      });
      addVideoNode(updatedVideo, videoIndex, videoItems.length);

      addLog('success', `视频 ${video.id} 重新生成完成`);
    } catch (error) {
      const err = error as Error;
      const errorVideo: VideoItem = { ...video, status: 'error', error: err.message, prompt: newPrompt || video.prompt };
      setVideoItems((prev) => {
        const newVideos = [...prev];
        newVideos[videoIndex] = errorVideo;
        return newVideos;
      });
      addVideoNode(errorVideo, videoIndex, videoItems.length);
      addLog('error', `视频 ${video.id} 重新生成失败: ${err.message}`);
    }
  }, [videoItems, addLog, addVideoNode]);

  // 设置视频重新生成 ref
  regenerateVideoRef.current = regenerateVideo;

  // 使用指定模型重新生成单个视频
  const regenerateVideoWithModel = useCallback(async (videoIndex: number, modelId: VideoModelId) => {
    const video = videoItems[videoIndex];
    if (!video) return;

    const modelName = VIDEO_MODELS[modelId]?.name || modelId;
    addLog('info', `使用 ${modelName} 重新生成视频 ${video.id}...`);

    try {
      const updatingVideo: VideoItem = {
        ...video,
        status: 'submitting',
        model: modelId,
        videoUrl: undefined,
        error: undefined,
      };
      setVideoItems((prev) => {
        const newVideos = [...prev];
        newVideos[videoIndex] = updatingVideo;
        return newVideos;
      });
      addVideoNode(updatingVideo, videoIndex, videoItems.length);

      const { taskId, error: submitError } = await submitVideoTaskAPI(updatingVideo, modelId);

      if (!taskId) {
        throw new Error(submitError || '提交失败');
      }

      const pollingVideo: VideoItem = { ...updatingVideo, status: 'polling', taskId };
      setVideoItems((prev) => {
        const newVideos = [...prev];
        newVideos[videoIndex] = pollingVideo;
        return newVideos;
      });
      addVideoNode(pollingVideo, videoIndex, videoItems.length);

      pollingRef.current[taskId] = true;
      const { videoUrl, error: pollError } = await pollVideoResultAPI(
        taskId,
        () => pollingRef.current[taskId] && !abortRef.current
      );
      delete pollingRef.current[taskId];

      if (!videoUrl) {
        throw new Error(pollError || '视频生成失败');
      }

      const updatedVideo: VideoItem = { ...updatingVideo, status: 'done', taskId, videoUrl };
      setVideoItems((prev) => {
        const newVideos = [...prev];
        newVideos[videoIndex] = updatedVideo;
        return newVideos;
      });
      addVideoNode(updatedVideo, videoIndex, videoItems.length);

      addLog('success', `视频 ${video.id} 使用 ${modelName} 重新生成完成`);
    } catch (error) {
      const err = error as Error;
      const errorVideo: VideoItem = { ...video, status: 'error', error: err.message, model: modelId };
      setVideoItems((prev) => {
        const newVideos = [...prev];
        newVideos[videoIndex] = errorVideo;
        return newVideos;
      });
      addVideoNode(errorVideo, videoIndex, videoItems.length);
      addLog('error', `视频 ${video.id} 重新生成失败: ${err.message}`);
    }
  }, [videoItems, addLog, addVideoNode]);

  // 设置换模型重新生成 ref
  regenerateVideoWithModelRef.current = regenerateVideoWithModel;

  // 批量重新生成所有角色参考图
  const batchRegenerateCharacters = useCallback(async () => {
    if (characters.length === 0) {
      addLog('warning', '没有角色需要重新生成');
      return;
    }

    addLog('info', `开始批量重新生成 ${characters.length} 个角色参考图`);
    updateNodeStatus('characters', 'running', '批量重新生成...');

    // 将所有角色状态设为 generating
    const updatingChars = characters.map((char) => ({
      ...char,
      status: 'generating' as const,
    }));
    setCharacters(updatingChars);
    updatingChars.forEach((char, i) => {
      addCharacterNode(char, i, characters.length);
    });

    // 并行生成所有角色图片
    const generateSingleCharacter = async (char: CharacterItem, index: number): Promise<CharacterItem> => {
      if (abortRef.current) {
        return { ...char, status: 'error' as const, error: '已取消' };
      }

      addLog('info', `重新生成角色 ${char.name} 的参考图...`);

      try {
        const imageUrl = await generateTextToImage(char.imagePrompt, '1:1');
        const ossUrl = await uploadToOSS(imageUrl, `char-${index}-${Date.now()}.png`);

        const updatedChar = { ...char, status: 'done' as const, imageUrl, ossUrl };

        setCharacters((prev) => {
          const newChars = [...prev];
          newChars[index] = updatedChar;
          return newChars;
        });
        addCharacterNode(updatedChar, index, characters.length);

        addLog('success', `角色 ${char.name} 参考图重新生成完成`);
        return updatedChar;
      } catch (error) {
        const err = error as Error;
        const errorChar = { ...char, status: 'error' as const, error: err.message };

        setCharacters((prev) => {
          const newChars = [...prev];
          newChars[index] = errorChar;
          return newChars;
        });
        addCharacterNode(errorChar, index, characters.length);

        addLog('error', `角色 ${char.name} 参考图重新生成失败: ${err.message}`);
        return errorChar;
      }
    };

    const results = await Promise.all(
      characters.map((char, index) => generateSingleCharacter(char, index))
    );

    const successCount = results.filter((c) => c.status === 'done').length;
    updateNodeStatus('characters', successCount > 0 ? 'success' : 'error', `${successCount}/${characters.length} 完成`);
  }, [characters, addLog, updateNodeStatus, addCharacterNode]);

  // 批量重新生成所有分镜图片
  const batchRegenerateScenes = useCallback(async () => {
    if (scenes.length === 0) {
      addLog('warning', '没有分镜需要重新生成');
      return;
    }

    addLog('info', `开始批量重新生成 ${scenes.length} 张分镜图`);
    updateNodeStatus('scenes', 'running', '批量重新生成...');

    const charImageUrls = characters
      .filter((c) => c.ossUrl)
      .map((c) => c.ossUrl!);

    // 将所有分镜状态设为 generating
    const updatingScenes = scenes.map((scene) => ({
      ...scene,
      imageStatus: 'generating' as const,
    }));
    setScenes(updatingScenes);
    updatingScenes.forEach((scene, i) => {
      addSceneNode(scene, i, scenes.length);
    });

    // 并行生成所有分镜图片
    const generateSingleScene = async (scene: SceneItem, index: number): Promise<SceneItem> => {
      if (abortRef.current) {
        return { ...scene, imageStatus: 'error' as const, error: '已取消' };
      }

      addLog('info', `重新生成分镜 ${scene.id}...`);

      try {
        let imageUrl: string;

        if (charImageUrls.length > 0) {
          imageUrl = await generateImageToEdit(charImageUrls, scene.imagePrompt, '16:9');
        } else {
          imageUrl = await generateTextToImage(scene.imagePrompt, '16:9');
        }

        const ossUrl = await uploadToOSS(imageUrl, `scene-${index}-${Date.now()}.png`);

        const updatedScene = { ...scene, imageStatus: 'done' as const, imageUrl, ossUrl };

        setScenes((prev) => {
          const newScenes = [...prev];
          newScenes[index] = updatedScene;
          return newScenes;
        });
        addSceneNode(updatedScene, index, scenes.length);

        addLog('success', `分镜 ${scene.id} 重新生成完成`);
        return updatedScene;
      } catch (error) {
        const err = error as Error;
        const errorScene = { ...scene, imageStatus: 'error' as const, error: err.message };

        setScenes((prev) => {
          const newScenes = [...prev];
          newScenes[index] = errorScene;
          return newScenes;
        });
        addSceneNode(errorScene, index, scenes.length);

        addLog('error', `分镜 ${scene.id} 重新生成失败: ${err.message}`);
        return errorScene;
      }
    };

    const results = await Promise.all(
      scenes.map((scene, index) => generateSingleScene(scene, index))
    );

    const successCount = results.filter((s) => s.imageStatus === 'done').length;
    updateNodeStatus('scenes', successCount > 0 ? 'success' : 'error', `${successCount}/${scenes.length} 完成`);
  }, [scenes, characters, addLog, updateNodeStatus, addSceneNode]);

  // 设置批量重新生成 refs
  batchRegenerateCharactersRef.current = batchRegenerateCharacters;
  batchRegenerateScenesRef.current = batchRegenerateScenes;

  // 生成视频 - 并行请求所有视频（每个分镜生成一个视频）
  const generateVideos = async (completedScenes: SceneItem[]): Promise<VideoItem[]> => {
    // 使用最新的 scenes 状态，确保获取重新生成后的图片
    const latestScenes = scenesRef.current.filter(s => s.imageStatus === 'done' && s.ossUrl);

    if (latestScenes.length < 1) {
      addLog('error', '至少需要1张图片才能生成视频');
      updateNodeStatus('videos', 'error', '图片不足');
      return [];
    }

    addLog('info', `开始并行生成 ${latestScenes.length} 个视频片段`);
    setStage('videos');
    updateNodeStatus('videos', 'running', '生成视频...');

    // 创建所有视频任务 - 每个分镜场景生成一个视频
    const videos: VideoItem[] = [];
    for (let i = 0; i < latestScenes.length; i++) {
      const scene = latestScenes[i];
      const nextScene = latestScenes[i + 1]; // 下一个分镜作为尾帧（如果存在）

      videos.push({
        id: `video${i + 1}`,
        index: i,
        prompt: scene.videoPrompt || `Scene ${i + 1} animation`,
        firstFrame: scene.ossUrl!,
        lastFrame: nextScene?.ossUrl, // 下一个分镜作为尾帧，最后一个视频没有尾帧
        status: 'submitting',
      });
    }

    setVideoItems(videos);
    // 添加所有视频节点（submitting状态）
    videos.forEach((video, i) => {
      addVideoNode(video, i, videos.length);
    });

    // 并行生成所有视频
    const generateSingleVideo = async (video: VideoItem, index: number): Promise<VideoItem> => {
      if (abortRef.current) {
        return { ...video, status: 'error' as const, error: '已取消' };
      }

      addLog('info', `生成视频 ${video.id}...`);

      try {
        const { taskId, error: submitError } = await submitVideoTaskAPI(video, selectedModel);

        if (!taskId) {
          throw new Error(submitError || '提交失败');
        }

        const pollingVideo = { ...video, status: 'polling' as const, taskId };
        setVideoItems((prev) => {
          const newVideos = [...prev];
          newVideos[index] = pollingVideo;
          return newVideos;
        });
        addVideoNode(pollingVideo, index, videos.length);

        pollingRef.current[taskId] = true;
        const { videoUrl, error: pollError } = await pollVideoResultAPI(
          taskId,
          () => pollingRef.current[taskId] && !abortRef.current
        );
        delete pollingRef.current[taskId];

        if (!videoUrl) {
          throw new Error(pollError || '视频生成失败');
        }

        const updatedVideo = { ...video, status: 'done' as const, taskId, videoUrl };
        setVideoItems((prev) => {
          const newVideos = [...prev];
          newVideos[index] = updatedVideo;
          return newVideos;
        });
        addVideoNode(updatedVideo, index, videos.length);

        addLog('success', `视频 ${video.id} 生成完成`);
        return updatedVideo;
      } catch (error) {
        const err = error as Error;
        const errorVideo = { ...video, status: 'error' as const, error: err.message };
        setVideoItems((prev) => {
          const newVideos = [...prev];
          newVideos[index] = errorVideo;
          return newVideos;
        });
        addVideoNode(errorVideo, index, videos.length);

        addLog('error', `视频 ${video.id} 生成失败: ${err.message}`);
        return errorVideo;
      }
    };

    // 使用 Promise.all 并行执行所有视频生成
    const results = await Promise.all(
      videos.map((video, index) => generateSingleVideo(video, index))
    );

    const successCount = results.filter((v) => v.status === 'done').length;
    updateNodeStatus('videos', successCount > 0 ? 'success' : 'error', `${successCount}/${videos.length} 完成`);

    return results.filter((v) => v.status === 'done');
  };

  // 合并视频
  const mergeVideos = async (completedVideos: VideoItem[]): Promise<string | null> => {
    if (completedVideos.length === 0) {
      addLog('error', '没有可用的视频进行合并');
      return null;
    }

    addLog('info', `开始合并 ${completedVideos.length} 个视频...`);
    setStage('merging');
    updateNodeStatus('output', 'running', '合并视频...');

    const videoUrls = completedVideos
      .sort((a, b) => a.index - b.index)
      .map((v) => v.videoUrl!)
      .filter(Boolean);

    if (videoUrls.length === 0) {
      addLog('error', '没有有效的视频URL');
      updateNodeStatus('output', 'error', '合并失败');
      return null;
    }

    let lastError: string | null = null;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      if (abortRef.current) {
        updateNodeStatus('output', 'error', '已取消');
        return null;
      }

      try {
        if (attempt > 1) {
          addLog('info', `第 ${attempt} 次重试合并...`);
        }

        const result = await mergeVideosAPI(videoUrls);

        if (result.success && result.videoUrl) {
          setMergedVideoUrl(result.videoUrl);
          // 更新完成节点为视频展示
          updateOutputNodeWithVideo(result.videoUrl);
          addLog('success', '视频合并完成');
          return result.videoUrl;
        } else {
          lastError = result.error || '合并失败';
          if (attempt < MAX_RETRIES) {
            addLog('warning', `合并失败，第 ${attempt} 次重试...`);
            await delay(RETRY_DELAY);
          }
        }
      } catch (error) {
        const err = error as Error;
        lastError = err.message;
        if (attempt < MAX_RETRIES) {
          addLog('warning', `合并出错，第 ${attempt} 次重试...`);
          await delay(RETRY_DELAY);
        }
      }
    }

    addLog('error', `视频合并失败 (已重试 ${MAX_RETRIES} 次): ${lastError}`);
    updateNodeStatus('output', 'error', lastError || '合并失败');
    return null;
  };

  // 重试合并视频
  const retryMergeVideos = useCallback(async () => {
    const completedVideos = videoItems.filter((v) => v.status === 'done' && v.videoUrl);
    if (completedVideos.length === 0) {
      addLog('warning', '没有已完成的视频可供合并');
      return;
    }

    addLog('info', `重新合并 ${completedVideos.length} 个视频...`);
    setStage('merging');
    updateNodeStatus('output', 'running', '重新合并...');

    const videoUrls = completedVideos
      .sort((a, b) => a.index - b.index)
      .map((v) => v.videoUrl!)
      .filter(Boolean);

    if (videoUrls.length === 0) {
      addLog('error', '没有有效的视频URL');
      updateNodeStatus('output', 'error', '合并失败');
      return;
    }

    try {
      const result = await mergeVideosAPI(videoUrls);

      if (result.success && result.videoUrl) {
        setMergedVideoUrl(result.videoUrl);
        updateOutputNodeWithVideo(result.videoUrl);
        addLog('success', '视频重新合并完成');
        setStage('completed');
      } else {
        addLog('error', `视频合并失败: ${result.error || '未知错误'}`);
        updateNodeStatus('output', 'error', result.error || '合并失败');
      }
    } catch (error) {
      const err = error as Error;
      addLog('error', `视频合并出错: ${err.message}`);
      updateNodeStatus('output', 'error', err.message);
    }
  }, [videoItems, addLog, updateNodeStatus, updateOutputNodeWithVideo]);

  // 设置重试合并视频 ref
  retryMergeVideosRef.current = retryMergeVideos;

  // 主工作流
  const runWorkflow = async () => {
    if (!videoUrl.trim()) {
      addLog('warning', '请输入视频URL或上传视频');
      return;
    }

    setIsRunning(true);
    abortRef.current = false;
    setLogs([]);
    setScriptResult('');
    setCharacters([]);
    setScenes([]);
    setVideoItems([]);
    setMergedVideoUrl(null);

    clearDynamicNodes();

    // 重置所有节点状态
    updateNodeStatus('input', 'success', '已输入视频');
    updateNodeStatus('script', 'pending', '生成分镜提示词');
    updateNodeStatus('characters', 'pending', '生成角色参考');
    updateNodeStatus('scenes', 'pending', '生成分镜图');
    updateNodeStatus('videos', 'pending', '首尾帧生成视频');
    updateNodeStatus('output', 'pending', '工作流完成');

    addLog('info', '工作流启动');
    addLog('info', isAutoMode ? '【自动模式】将自动完成所有步骤' : '【手动模式】每个步骤完成后需手动继续');

    try {
      // 1. 生成脚本
      const parsed = await generateScript();
      if (!parsed || parsed.scenes.length === 0 || abortRef.current) {
        throw new Error('脚本生成失败或未解析出分镜');
      }
      await waitForContinue('脚本分析');
      if (abortRef.current) return;

      // 2. 生成角色参考图
      const completedCharacters = await generateCharacterImages(parsed.characters);
      relayoutNodes(); // 重新布局节点
      await waitForContinue('角色参考图生成');
      if (abortRef.current) return;

      // 3. 生成分镜图片
      const completedScenes = await generateSceneImages(parsed.scenes, completedCharacters);
      if (completedScenes.length < 1 || abortRef.current) {
        throw new Error('分镜图片生成失败或数量不足');
      }
      relayoutNodes(); // 重新布局节点
      await waitForContinue('分镜图片生成');
      if (abortRef.current) return;

      // 4. 生成视频
      const completedVideos = await generateVideos(completedScenes);
      if (completedVideos.length === 0 || abortRef.current) {
        throw new Error('视频生成失败');
      }
      relayoutNodes(); // 重新布局节点
      await waitForContinue('视频片段生成');
      if (abortRef.current) return;

      // 5. 合并视频
      const mergedUrl = await mergeVideos(completedVideos);
      if (!mergedUrl || abortRef.current) {
        throw new Error('视频合并失败');
      }

      relayoutNodes(); // 最终重新布局
      setStage('completed');
      // 注意：不再调用 updateNodeStatus，因为 mergeVideos 成功后已经通过 updateOutputNodeWithVideo 更新了节点
      addLog('success', '工作流完成！');
    } catch (error) {
      if (!abortRef.current) {
        const err = error as Error;
        setStage('error');
        updateNodeStatus('output', 'error', err.message);
        addLog('error', `工作流中断: ${err.message}`);
      }
    } finally {
      setIsRunning(false);
      setWaitingForContinue(false);
      continueResolveRef.current = null;
    }
  };

  // 停止工作流
  const stopWorkflow = () => {
    abortRef.current = true;
    Object.keys(pollingRef.current).forEach((key) => {
      pollingRef.current[key] = false;
    });
    // 如果在等待继续，也要清除
    if (continueResolveRef.current) {
      continueResolveRef.current();
      continueResolveRef.current = null;
    }
    setWaitingForContinue(false);
    addLog('warning', '工作流已停止');
    setIsRunning(false);
  };

  // 重置工作流
  const resetWorkflow = () => {
    stopWorkflow();
    setStage('idle');
    setVideoUrl('');
    setScriptResult('');
    setCharacters([]);
    setScenes([]);
    setVideoItems([]);
    setMergedVideoUrl(null);
    setLogs([]);

    clearDynamicNodes();

    // 重置 output 节点类型为 workflowNode（可能被改为 videoNode）
    setNodes((nds) =>
      nds.map((node) => {
        if (node.id === 'output') {
          return {
            ...node,
            type: 'workflowNode',
            data: {
              label: '完成',
              icon: <CheckCircle className="w-5 h-5" />,
              description: '工作流完成',
              status: 'pending' as NodeStatus,
              nodeType: 'main',
            } as WorkflowNodeData,
          };
        }
        return node;
      })
    );

    updateNodeStatus('input', 'pending', '上传或输入URL');
    updateNodeStatus('script', 'pending', '生成分镜提示词');
    updateNodeStatus('characters', 'pending', '生成角色参考');
    updateNodeStatus('scenes', 'pending', '生成分镜图');
    updateNodeStatus('videos', 'pending', '首尾帧生成视频');
  };

  // 节点变更处理（支持拖拽）
  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      setNodes((nds) => applyNodeChanges(changes, nds));
    },
    []
  );

  // 边变更处理
  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      setEdges((eds) => applyEdgeChanges(changes, eds));
    },
    []
  );

  return {
    // 状态
    stage,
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
    scriptResult,
    characters,
    scenes,
    videoItems,
    mergedVideoUrl,
    logs,
    nodes,
    edges,
    setNodes,
    setEdges,
    onNodesChange,
    onEdgesChange,
    // 预览
    previewContent,
    closePreview,
    handlePreview,
    // 方法
    runWorkflow,
    stopWorkflow,
    resetWorkflow,
    continueWorkflow,
    updateNodeStatus,
    handleVideoUpload,
    regenerateSceneImage,
    regenerateCharacterImage,
  };
}
