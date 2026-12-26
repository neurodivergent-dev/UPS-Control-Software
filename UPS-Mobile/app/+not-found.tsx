import React from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Key } from '../components/device/Key';
import { Screen } from '../components/device/Screen';

export default function NotFoundScreen() {
  const { t } = useTranslation();
  return (
    <Screen bare title={t('not_found.title')}>
      <Key accent label={t('not_found.home')} onPress={() => router.replace('/(tabs)')} />
    </Screen>
  );
}
