import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import { type Href, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { font, radius, space, stroke, type, useDesign } from '../../constants/design';
import { useTheme } from '../../contexts/ThemeContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { AI_PROVIDERS } from '../../services/aiService';
import { Choice } from '../../components/device/Choice';
import { NavRow } from '../../components/device/NavRow';
import { SchemePicker } from '../../components/device/SchemePicker';
import { Key } from '../../components/device/Key';
import { Screen, Section } from '../../components/device/Screen';

const PRIVACY_URL = 'https://metaframe-labs.github.io/PrivacyPolicy/';

const LANGUAGES = [
  { id: 'tr', label: 'Türkçe' },
  { id: 'en', label: 'English' },
];

export default function SettingsScreen() {
  const d = useDesign();
  const { t, i18n } = useTranslation();
  const { isPro } = useSubscription();
  const { aiProvider, serverIp } = useTheme();
  const [langOpen, setLangOpen] = useState(false);
  const provider = AI_PROVIDERS.find((p) => p.id === aiProvider);
  const lang = i18n.language.startsWith('tr') ? 'tr' : 'en';
  const langLabel = LANGUAGES.find((l) => l.id === lang)?.label ?? 'English';

  const runSetupAgain = async () => {
    await AsyncStorage.removeItem('HAS_COMPLETED_ONBOARDING');
    router.replace('/onboarding');
  };

  const selectLanguage = (id: string) => {
    i18n.changeLanguage(id);
    setLangOpen(false);
  };

  return (
    <Screen title={t('settings.title')}>
      <Section title={isPro ? t('settings.pro_on') : 'UPS Control Pro'}>
        <Text style={[styles.text, { color: d.sub }]}>{t('settings.pro_text')}</Text>
        {!isPro && <Key accent label={t('settings.pro_off')} onPress={() => router.push('/paywall')} />}
      </Section>

      <Section title={t('settings.scheme')}><SchemePicker /></Section>

      <View>
        <NavRow title={t('settings.connection')} value={serverIp || undefined} onPress={() => router.push('/connection' as Href)} />
        <NavRow title={t('settings.language')} value={langLabel} onPress={() => setLangOpen(true)} />
        <NavRow title={t('settings.ai')} value={provider?.name} onPress={() => router.push('/providers')} />
        <NavRow title={t('settings.help')} onPress={() => router.push('/help')} />
      </View>

      <Key label={t('settings.reset')} onPress={runSetupAgain} />
      <View style={styles.footer}>
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL)} style={styles.link}>
          <Text style={[styles.text, styles.underline, { color: d.ink }]}>{t('settings.privacy')}</Text>
        </Pressable>
        <Text style={[styles.text, { color: d.sub }]}>MetaFrame Labs</Text>
      </View>

      <Modal visible={langOpen} transparent animationType="fade" onRequestClose={() => setLangOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setLangOpen(false)}>
          <Pressable
            onPress={() => {}}
            style={[styles.modalCard, { backgroundColor: d.paper, borderColor: d.idle }]}
          >
            <Text style={[styles.modalTitle, { color: d.ink }]}>{t('settings.language')}</Text>
            <Choice value={lang} onChange={selectLanguage} options={LANGUAGES} />
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: font.regular, fontSize: type.label, lineHeight: 24 },
  underline: { textDecorationLine: 'underline' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { minHeight: 48, justifyContent: 'center' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.56)',
    justifyContent: 'center',
    padding: space.l,
  },
  modalCard: {
    borderRadius: radius * 1.5,
    borderWidth: stroke,
    padding: space.l,
    gap: space.m,
  },
  modalTitle: {
    fontFamily: font.bold,
    fontSize: type.body,
  },
});
