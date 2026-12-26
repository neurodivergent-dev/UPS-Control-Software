import React from 'react';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { TabBar } from '../../components/device/TabBar';

export default function TabLayout() {
  const { t } = useTranslation();
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: t('tabs.now') }} />
      <Tabs.Screen name="logs" options={{ title: t('tabs.history') }} />
      <Tabs.Screen name="hardware" options={{ title: t('tabs.device') }} />
      <Tabs.Screen name="ai-audit" options={{ title: t('tabs.ai') }} />
      <Tabs.Screen name="settings" options={{ title: t('tabs.settings') }} />
    </Tabs>
  );
}
