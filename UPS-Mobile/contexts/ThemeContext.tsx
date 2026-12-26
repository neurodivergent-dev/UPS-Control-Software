import React, { createContext, useContext, useState, useMemo, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import { schemes, SchemeId } from '../constants/schemes';
import { fetchUPSData, isOnBattery } from '../services/upsService';
import { useAutoReconnect } from '../services/useAutoReconnect';
import { AIProvider, ProviderConfig, ProviderConfigMap, DEFAULT_PROVIDER_CONFIGS, withoutDefaultModels } from '../services/aiService';

interface ThemeContextType {
  /** The colour of the body. */
  scheme: SchemeId;
  setScheme: (scheme: SchemeId) => void;
  /** True while the UPS runs from its battery. */
  onBattery: boolean;
  apiKey: string;
  setApiKey: (key: string) => void;
  modelId: string;
  setModelId: (id: string) => void;
  serverIp: string;
  setServerIp: (ip: string) => void;
  upsModel: string;
  setUpsModel: (model: string) => void;
  upsTopology: string;
  setUpsTopology: (topology: string) => void;
  aiProvider: AIProvider;
  setAiProvider: (provider: AIProvider) => void;
  providerConfigs: ProviderConfigMap;
  updateProviderConfig: (provider: AIProvider, patch: Partial<ProviderConfig>) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [scheme, setScheme] = useState<SchemeId>('orange');
  const [apiKey, setApiKey] = useState<string>('');
  const [modelId, setModelId] = useState<string>('');
  const [serverIp, setServerIp] = useState<string>('192.168.1.203');
  const [upsModel, setUpsModel] = useState<string>('ONLINE UPS');
  const [upsTopology, setUpsTopology] = useState<string>('ONLINE TOWER');
  const [aiProvider, setAiProvider] = useState<AIProvider>('ollama');
  const [providerConfigs, setProviderConfigs] = useState<ProviderConfigMap>(DEFAULT_PROVIDER_CONFIGS);
  const [isLoaded, setIsLoaded] = useState(false);
  // Only listens to the readings that the screens fetch
  const link = useQuery({ queryKey: ['upsData', serverIp], queryFn: () => fetchUPSData(serverIp), enabled: false, select: (data) => isOnBattery(data?.workInfo?.workMode) });
  const onBattery = !!link.data && !link.isError;
  useAutoReconnect();

  // Load configuration from device storage on startup
  useEffect(() => {
    const loadConfig = async () => {
      try {
        const saved = await AsyncStorage.getItem('UPS_CORE_CONFIG');
        if (saved) {
          const config = JSON.parse(saved);
          if (config.scheme in schemes) setScheme(config.scheme);
          if (config.apiKey) setApiKey(config.apiKey);
          if (config.modelId) setModelId(config.modelId);
          if (config.serverIp) setServerIp(config.serverIp);
          if (config.upsModel) setUpsModel(config.upsModel);
          if (config.upsTopology) setUpsTopology(config.upsTopology);
          if (config.aiProvider) setAiProvider(config.aiProvider);
          if (config.providerConfigs) {
            setProviderConfigs((prev) => withoutDefaultModels({ ...prev, ...config.providerConfigs }));
          } else if (config.apiKey || config.modelId) {
            setProviderConfigs((prev) => withoutDefaultModels({
              ...prev,
              groq: {
                ...prev.groq,
                apiKey: config.apiKey || prev.groq.apiKey,
                model: config.modelId || prev.groq.model,
              },
            }));
          }
        }
      } catch (e) {
        console.error('Failed to load system config:', e);
      } finally {
        setIsLoaded(true);
      }
    };
    loadConfig();
  }, []);

  const updateProviderConfig = React.useCallback((provider: AIProvider, patch: Partial<ProviderConfig>) => {
    setProviderConfigs((prev) => ({
      ...prev,
      [provider]: { ...prev[provider], ...patch },
    }));
  }, []);

  const activeConfig = providerConfigs[aiProvider] || DEFAULT_PROVIDER_CONFIGS.groq;
  const derivedApiKey = activeConfig.apiKey ?? apiKey;
  const derivedModelId = activeConfig.model ?? modelId;

  const handleSetApiKey = React.useCallback((key: string) => {
    setApiKey(key);
    updateProviderConfig(aiProvider, { apiKey: key });
  }, [aiProvider, updateProviderConfig]);

  const handleSetModelId = React.useCallback((id: string) => {
    setModelId(id);
    updateProviderConfig(aiProvider, { model: id });
  }, [aiProvider, updateProviderConfig]);

  // Save configuration to device storage whenever states change
  useEffect(() => {
    if (isLoaded) {
      const saveConfig = async () => {
        try {
          await AsyncStorage.setItem('UPS_CORE_CONFIG', JSON.stringify({
            scheme,
            apiKey: derivedApiKey,
            modelId: derivedModelId,
            serverIp,
            upsModel,
            upsTopology,
            aiProvider,
            providerConfigs,
          }));
        } catch (e) {
          console.error('Failed to save system config:', e);
        }
      };
      saveConfig();
    }
  }, [scheme, derivedApiKey, derivedModelId, serverIp, upsModel, upsTopology, aiProvider, providerConfigs, isLoaded]);

  const contextValue = useMemo(() => {
    return {
      scheme,
      setScheme,
      onBattery,
      apiKey: derivedApiKey,
      setApiKey: handleSetApiKey,
      modelId: derivedModelId,
      setModelId: handleSetModelId,
      serverIp,
      setServerIp,
      upsModel,
      setUpsModel,
      upsTopology,
      setUpsTopology,
      aiProvider,
      setAiProvider,
      providerConfigs,
      updateProviderConfig
    };
  }, [scheme, onBattery, derivedApiKey, handleSetApiKey, derivedModelId, handleSetModelId, serverIp, upsModel, upsTopology, aiProvider, providerConfigs, updateProviderConfig]);

  if (!isLoaded) return null; // Wait for config hydration

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) throw new Error('useTheme must be used within a ThemeProvider');
  return context;
}
