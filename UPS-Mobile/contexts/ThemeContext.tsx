import React, { createContext, useContext, useState, useMemo, useEffect } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Theme, AppTheme } from '../constants/Theme';
import { AIProvider, ProviderConfig, ProviderConfigMap, DEFAULT_PROVIDER_CONFIGS } from '../services/aiService';

export type ThemeMode = 'light' | 'dark' | 'system';
export type AccentColor = 
  | 'neon_pulse'
  | 'purple' 
  | 'blue' 
  | 'emerald' 
  | 'amber' 
  | 'rose' 
  | 'industrial' 
  | 'orange' 
  | 'crimson' 
  | 'teal' 
  | 'indigo' 
  | 'slate' 
  | 'gold' 
  | 'mint' 
  | 'cyan' 
  | 'violet' 
  | 'forest' 
  | 'coffee' 
  | 'frost'
  // Ultra-Vibrant Dual-Tone & Cyberpunk Gradient Themes
  | 'cyberpunk'
  | 'synthwave'
  | 'matrix'
  | 'hyperdrive'
  | 'plasma'
  | 'aurora'
  | 'supernova'
  | 'vaporwave'
  | 'toxic'
  | 'midnight'
  | 'lava'
  | 'neon_ocean'
  | 'nebula'
  | 'sunset'
  | 'tokyo_neon'
  | 'bloodmoon'
  | 'cosmic'
  | 'deep_space';

export interface PaletteColors {
  primary: string;
  secondary: string;
  gradient: [string, string];
  muted: string;
}

export const Palettes: Record<AccentColor, PaletteColors> = {
  // Signature & Classic
  neon_pulse: { primary: '#00E5FF', secondary: '#A855F7', gradient: ['#00E5FF', '#A855F7'], muted: '#00E5FF25' },
  purple: { primary: '#BC00FF', secondary: '#8A2BE2', gradient: ['#BC00FF', '#8A2BE2'], muted: '#BC00FF20' },
  blue: { primary: '#3b82f6', secondary: '#1d4ed8', gradient: ['#3b82f6', '#1d4ed8'], muted: '#3b82f620' },
  emerald: { primary: '#10b981', secondary: '#059669', gradient: ['#10b981', '#059669'], muted: '#10b98120' },
  amber: { primary: '#f59e0b', secondary: '#d97706', gradient: ['#f59e0b', '#d97706'], muted: '#f59e0b20' },
  rose: { primary: '#f43f5e', secondary: '#e11d48', gradient: ['#f43f5e', '#e11d48'], muted: '#f43f5e20' },
  industrial: { primary: '#64748b', secondary: '#334155', gradient: ['#64748b', '#334155'], muted: '#64748b20' },
  orange: { primary: '#ff7e5f', secondary: '#feb47b', gradient: ['#ff7e5f', '#feb47b'], muted: '#ff7e5f20' },
  crimson: { primary: '#e91e63', secondary: '#c2185b', gradient: ['#e91e63', '#c2185b'], muted: '#e91e6320' },
  teal: { primary: '#00ced1', secondary: '#20b2aa', gradient: ['#00ced1', '#20b2aa'], muted: '#00ced120' },
  indigo: { primary: '#4b0082', secondary: '#6a5acd', gradient: ['#4b0082', '#6a5acd'], muted: '#4b008220' },
  slate: { primary: '#475569', secondary: '#1e293b', gradient: ['#475569', '#1e293b'], muted: '#47556920' },
  gold: { primary: '#ffd700', secondary: '#b8860b', gradient: ['#ffd700', '#b8860b'], muted: '#ffd70020' },
  mint: { primary: '#98ff98', secondary: '#3cb371', gradient: ['#98ff98', '#3cb371'], muted: '#98ff9820' },
  cyan: { primary: '#00ffff', secondary: '#00ced1', gradient: ['#00ffff', '#00ced1'], muted: '#00ffff20' },
  violet: { primary: '#ee82ee', secondary: '#9400d3', gradient: ['#ee82ee', '#9400d3'], muted: '#ee82ee20' },
  forest: { primary: '#228b22', secondary: '#006400', gradient: ['#228b22', '#006400'], muted: '#228b2220' },
  coffee: { primary: '#6f4e37', secondary: '#3c2a21', gradient: ['#6f4e37', '#3c2a21'], muted: '#6f4e3720' },
  frost: { primary: '#ffffff', secondary: '#e2e8f0', gradient: ['#ffffff', '#cbd5e1'], muted: '#ffffff40' },

  // 🔥 Ultra Vibrant & Cyberpunk Gradient Themes
  cyberpunk: { primary: '#FEE500', secondary: '#FF007A', gradient: ['#FEE500', '#FF007A'], muted: '#FEE50025' },
  synthwave: { primary: '#FF1381', secondary: '#00F5FF', gradient: ['#FF1381', '#00F5FF'], muted: '#FF138125' },
  matrix: { primary: '#00FF66', secondary: '#059669', gradient: ['#00FF66', '#059669'], muted: '#00FF6625' },
  hyperdrive: { primary: '#7928CA', secondary: '#0070F3', gradient: ['#7928CA', '#0070F3'], muted: '#7928CA25' },
  plasma: { primary: '#D946EF', secondary: '#FF3366', gradient: ['#D946EF', '#FF3366'], muted: '#D946EF25' },
  aurora: { primary: '#00F5D4', secondary: '#7B2CBF', gradient: ['#00F5D4', '#7B2CBF'], muted: '#00F5D425' },
  supernova: { primary: '#FF0844', secondary: '#FFB199', gradient: ['#FF0844', '#FFB199'], muted: '#FF084425' },
  vaporwave: { primary: '#C084FC', secondary: '#38BDF8', gradient: ['#C084FC', '#38BDF8'], muted: '#C084FC25' },
  toxic: { primary: '#CCFF00', secondary: '#10B981', gradient: ['#CCFF00', '#10B981'], muted: '#CCFF0025' },
  midnight: { primary: '#6366F1', secondary: '#3B82F6', gradient: ['#6366F1', '#3B82F6'], muted: '#6366F125' },
  lava: { primary: '#FF4500', secondary: '#FF8C00', gradient: ['#FF4500', '#FF8C00'], muted: '#FF450025' },
  neon_ocean: { primary: '#00E5FF', secondary: '#2979FF', gradient: ['#00E5FF', '#2979FF'], muted: '#00E5FF25' },
  nebula: { primary: '#A855F7', secondary: '#EC4899', gradient: ['#A855F7', '#EC4899'], muted: '#A855F725' },
  sunset: { primary: '#FB923C', secondary: '#DB2777', gradient: ['#FB923C', '#DB2777'], muted: '#FB923C25' },
  tokyo_neon: { primary: '#00D2FF', secondary: '#92FE9D', gradient: ['#00D2FF', '#92FE9D'], muted: '#00D2FF25' },
  bloodmoon: { primary: '#FF0055', secondary: '#990033', gradient: ['#FF0055', '#990033'], muted: '#FF005525' },
  cosmic: { primary: '#F59E0B', secondary: '#14B8A6', gradient: ['#F59E0B', '#14B8A6'], muted: '#F59E0B25' },
  deep_space: { primary: '#E2E8F0', secondary: '#38BDF8', gradient: ['#E2E8F0', '#38BDF8'], muted: '#38BDF825' },
};

interface ThemeContextType {
  theme: AppTheme;
  isDark: boolean;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  accent: AccentColor;
  setAccent: (color: AccentColor) => void;
  palette: PaletteColors;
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
  glowRaysEnabled: boolean;
  setGlowRaysEnabled: (enabled: boolean) => void;
  aiProvider: AIProvider;
  setAiProvider: (provider: AIProvider) => void;
  providerConfigs: ProviderConfigMap;
  updateProviderConfig: (provider: AIProvider, patch: Partial<ProviderConfig>) => void;
}

const softenHexForLightMode = (hex: string): string => {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  let l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  // Tone down neon saturation and lower bright lightness so accents stay crisp & subtle on light backgrounds
  const newS = Math.min(s, 0.76);
  const newL = l > 0.42 ? Math.max(0.32, l * 0.74) : l;

  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  let nr: number, ng: number, nb: number;
  if (newS === 0) {
    nr = ng = nb = newL;
  } else {
    const q = newL < 0.5 ? newL * (1 + newS) : newL + newS - newL * newS;
    const p = 2 * newL - q;
    nr = hue2rgb(p, q, h + 1 / 3);
    ng = hue2rgb(p, q, h);
    nb = hue2rgb(p, q, h - 1 / 3);
  }

  const toHex = (x: number) => Math.round(x * 255).toString(16).padStart(2, '0');
  return `#${toHex(nr)}${toHex(ng)}${toHex(nb)}`;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>('system');
  const [accent, setAccent] = useState<AccentColor>('neon_pulse');
  const [apiKey, setApiKey] = useState<string>('');
  const [modelId, setModelId] = useState<string>('llama-3.3-70b-versatile');
  const [serverIp, setServerIp] = useState<string>('192.168.1.203');
  const [upsModel, setUpsModel] = useState<string>('ONLINE UPS');
  const [upsTopology, setUpsTopology] = useState<string>('ONLINE TOWER');
  const [glowRaysEnabled, setGlowRaysEnabled] = useState<boolean>(false);
  const [aiProvider, setAiProvider] = useState<AIProvider>('ollama');
  const [providerConfigs, setProviderConfigs] = useState<ProviderConfigMap>(DEFAULT_PROVIDER_CONFIGS);
  const [isLoaded, setIsLoaded] = useState(false);
  const systemColorScheme = useColorScheme();

  // Load configuration from device storage on startup
  useEffect(() => {
    const loadConfig = async () => {
      try {
        const saved = await AsyncStorage.getItem('UPS_CORE_CONFIG');
        if (saved) {
          const config = JSON.parse(saved);
          if (config.mode) setMode(config.mode);
          if (config.accent) setAccent(config.accent);
          if (config.apiKey) setApiKey(config.apiKey);
          if (config.modelId) setModelId(config.modelId);
          if (config.serverIp) setServerIp(config.serverIp);
          if (config.upsModel) setUpsModel(config.upsModel);
          if (config.upsTopology) setUpsTopology(config.upsTopology);
          if (typeof config.glowRaysEnabled === 'boolean') setGlowRaysEnabled(config.glowRaysEnabled);
          if (config.aiProvider) setAiProvider(config.aiProvider);
          if (config.providerConfigs) {
            setProviderConfigs((prev) => ({ ...prev, ...config.providerConfigs }));
          } else if (config.apiKey || config.modelId) {
            setProviderConfigs((prev) => ({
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
            mode,
            accent,
            apiKey: derivedApiKey,
            modelId: derivedModelId,
            serverIp,
            upsModel,
            upsTopology,
            glowRaysEnabled,
            aiProvider,
            providerConfigs,
          }));
        } catch (e) {
          console.error('Failed to save system config:', e);
        }
      };
      saveConfig();
    }
  }, [mode, accent, derivedApiKey, derivedModelId, serverIp, upsModel, upsTopology, glowRaysEnabled, aiProvider, providerConfigs, isLoaded]);

  const isDark = useMemo(() => {
    if (mode === 'system') return systemColorScheme === 'dark';
    return mode === 'dark';
  }, [mode, systemColorScheme]);

  const palette = useMemo(() => {
    const basePalette = Palettes[accent] || Palettes['neon_pulse'];
    // Special Case: Frost (White) on Light mode should be dark for readability
    if (accent === 'frost' && !isDark) {
      return {
        ...basePalette,
        primary: '#0f172a',
        secondary: '#334155',
        gradient: ['#0f172a', '#334155'] as [string, string],
        muted: '#0f172a18'
      };
    }
    if (!isDark) {
      const primary = softenHexForLightMode(basePalette.primary);
      const secondary = softenHexForLightMode(basePalette.secondary);
      return {
        primary,
        secondary,
        gradient: [primary, secondary] as [string, string],
        muted: `${primary}18`,
      };
    }
    return basePalette;
  }, [accent, isDark]);

  const contextValue = useMemo(() => {
    const baseTheme = isDark ? Theme.dark : Theme.light;
    return {
      theme: {
        ...baseTheme,
        colors: {
          ...baseTheme.colors,
          accent: {
            ...baseTheme.colors.accent,
            primary: palette.primary,
            secondary: palette.secondary,
            primaryMuted: palette.muted,
          }
        }
      },
      isDark,
      mode,
      setMode,
      accent,
      setAccent,
      palette,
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
      glowRaysEnabled,
      setGlowRaysEnabled,
      aiProvider,
      setAiProvider,
      providerConfigs,
      updateProviderConfig
    };
  }, [isDark, mode, accent, palette, derivedApiKey, handleSetApiKey, derivedModelId, handleSetModelId, serverIp, upsModel, upsTopology, glowRaysEnabled, aiProvider, providerConfigs, updateProviderConfig]);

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
