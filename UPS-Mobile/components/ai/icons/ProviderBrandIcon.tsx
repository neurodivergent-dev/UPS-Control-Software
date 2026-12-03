import React from 'react';
import GeminiIcon from './GeminiIcon';
import ClaudeIcon from './ClaudeIcon';
import OpenAIIcon from './OpenAIIcon';
import XaiIcon from './XaiIcon';
import GroqIcon from './GroqIcon';
import DeepSeekIcon from './DeepSeekIcon';
import OllamaIcon from './OllamaIcon';
import LmStudioIcon from './LmStudioIcon';
import OpenRouterIcon from './OpenRouterIcon';
import { AIProvider } from '../../../services/aiService';

interface ProviderBrandIconProps {
  provider: AIProvider | string;
  size?: number;
  color?: string;
}

/** Maps each AI provider id to its brand mark */
export default function ProviderBrandIcon({
  provider,
  size = 18,
  color = '#ffffff',
}: ProviderBrandIconProps) {
  switch (provider) {
    case 'gemini':
      return <GeminiIcon size={size} color={color} />;
    case 'claude':
      return <ClaudeIcon size={size} color={color} />;
    case 'openai':
      return <OpenAIIcon size={size} color={color} />;
    case 'xai':
      return <XaiIcon size={size} color={color} />;
    case 'groq':
      return <GroqIcon size={size} color={color} />;
    case 'deepseek':
      return <DeepSeekIcon size={size} color={color} />;
    case 'ollama':
    case 'ollama_cloud':
      return <OllamaIcon size={size} color={color} />;
    case 'lmstudio':
      return <LmStudioIcon size={size} color={color} />;
    case 'openrouter':
      return <OpenRouterIcon size={size} color={color} />;
    default:
      return null;
  }
}
