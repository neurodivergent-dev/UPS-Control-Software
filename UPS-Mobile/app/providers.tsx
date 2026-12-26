import React from 'react';
import { useTranslation } from 'react-i18next';
import { AIProviderSelector } from '../components/ai/AIProviderSelector';
import { Screen } from '../components/device/Screen';

export default function ProvidersScreen() {
  const { t } = useTranslation();
  return <Screen bare back title={t('settings.ai')}><AIProviderSelector /></Screen>;
}
