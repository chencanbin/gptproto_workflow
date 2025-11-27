'use client';

import { useState, useEffect, useCallback } from 'react';

const API_KEY_STORAGE_KEY = 'video-workflow-api-key';

export function useApiKey() {
  const [apiKey, setApiKeyState] = useState<string>('');
  const [isLoaded, setIsLoaded] = useState(false);

  // 从 localStorage 加载 API Key
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedKey = localStorage.getItem(API_KEY_STORAGE_KEY);
      setApiKeyState(savedKey || '');
      setIsLoaded(true);
    }
  }, []);

  // 保存 API Key 到 localStorage
  const setApiKey = useCallback((key: string) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(API_KEY_STORAGE_KEY, key);
      setApiKeyState(key);
    }
  }, []);

  // 检查是否有有效的 API Key
  const hasApiKey = Boolean(apiKey && apiKey.trim());

  return {
    apiKey,
    setApiKey,
    hasApiKey,
    isLoaded,
  };
}
