import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { font, space, type, useDesign } from '../../constants/design';
import { useTheme } from '../../contexts/ThemeContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { AI_PROVIDERS, formatAIOutputForMarkdown, isLocalProvider } from '../../services/aiService';
import { parseReport, SavedReport, withoutThinking } from '../../services/aiReport';
import { analyzeUPSWithAI, useUPSData } from '../../services/upsService';
import { NavRow } from '../../components/device/NavRow';
import { Key } from '../../components/device/Key';
import { Report } from '../../components/device/Report';
import { Screen } from '../../components/device/Screen';
import { Speaker } from '../../components/device/Speaker';

const AI_CACHE_KEY = '@ups_ai_analysis_cache';
/** The title, the texts, the keys, the provider line, the tabs and the space between them. */
const AROUND_SPEAKER = 500;

/** Earlier versions saved only the text. */
const readSaved = (cached: string): SavedReport => {
  try {
    const saved = JSON.parse(cached);
    if (typeof saved?.text === 'string') return saved;
  } catch {
    // Plain text
  }
  return { text: cached };
};

export default function AIScreen() {
  const d = useDesign();
  const { t, i18n } = useTranslation();
  const { width, height } = useSafeAreaFrame();
  const insets = useSafeAreaInsets();
  const { serverIp, aiProvider, providerConfigs } = useTheme();
  const { isPro } = useSubscription();
  const { data, isError } = useUPSData(serverIp);
  const [saved, setSaved] = useState<SavedReport | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(AI_CACHE_KEY)
      .then((cached) => cached && setSaved(readSaved(cached)))
      .catch((e) => console.error('Failed to load the AI report', e));
  }, []);

  const provider = AI_PROVIDERS.find((p) => p.id === aiProvider) ?? AI_PROVIDERS[0];
  const config = providerConfigs[provider.id];
  const info = isError ? undefined : data?.workInfo;
  const locked = !isPro && !isLocalProvider(provider.id);
  const noKey = provider.requiresKey && !config?.apiKey?.trim();
  const state = busy ? 'working' : locked ? 'locked' : noKey ? 'no_key' : !info ? 'no_data' : 'ready';

  const analyze = async () => {
    if (!info) return;
    setBusy(true);
    setError('');
    try {
      const result: SavedReport = { text: await analyzeUPSWithAI(provider.id, config, info), at: Date.now(), provider: provider.name };
      setSaved(result);
      await AsyncStorage.setItem(AI_CACHE_KEY, JSON.stringify(result));
    } catch (e: any) {
      setError(t('ai.failed', { error: e?.response?.data?.error?.message ?? e?.message ?? '' }));
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    setSaved(null);
    await AsyncStorage.removeItem(AI_CACHE_KEY);
  };

  const shown = busy ? null : saved;
  const text = shown && formatAIOutputForMarkdown(withoutThinking(shown.text));
  const report = text ? parseReport(text) : null;
  const room = height - insets.top - insets.bottom - AROUND_SPEAKER;
  const size = shown ? 236 : Math.min(336, width - 76, Math.max(190, room));
  const made = shown?.at && new Date(shown.at).toLocaleString(i18n.language, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

  return (
    <Screen title={shown && state === 'ready' ? t('ai.done') : t(`ai.${state}`)}>
      <Speaker
        size={size}
        speaking={busy}
        result={!shown ? undefined : report ? { label: t('ai.condition'), word: t(`ai.level.${report.level}`), level: report.level }
          : { label: t('ai.report'), word: t('ai.report_ready'), level: 'ok' }}
      />
      {!!error && <Text accessibilityLiveRegion="polite" style={[styles.text, styles.middle, { color: d.ink }]}>{error}</Text>}
      {!shown && !error && (
        <Text style={[styles.text, styles.middle, { color: d.ink }]}>
          {t('ai.intro')} {isLocalProvider(provider.id) ? t('ai.privacy_local') : t('ai.privacy_cloud', { provider: provider.name })}
        </Text>
      )}
      {report ? (
        <View>
          <Text style={[styles.summary, { color: d.ink }]}>{report.summary}</Text>
          {report.findings.map((f, i) => (
            <View key={`${i}-${f.name}`} accessible style={[styles.finding, { borderColor: d.idle }]}>
              <Text style={[styles.name, { color: d.ink }]}>{f.name}</Text>
              <Text style={[styles.text, styles.flex, { color: d.ink }]}>{f.text}</Text>
            </View>
          ))}
        </View>
      ) : !!text && <Report text={text} />}
      <View style={styles.keys}>
        {locked ? (
          <Key accent label={t('settings.pro_off')} height={64} onPress={() => router.push('/paywall')} style={styles.flex} />
        ) : (
          <Key accent label={t('ai.analyze')} height={64} busy={busy} disabled={state !== 'ready' && !busy} onPress={analyze} style={styles.flex} />
        )}
        <Key label={t('ai.ask')} height={64} onPress={() => router.push('/chat')} style={styles.flex} />
      </View>
      {shown && (
        <View style={styles.foot}>
          <Text style={[styles.text, styles.flex, { color: d.sub }]}>{[made, shown.provider].filter(Boolean).join(', ')}</Text>
          <Pressable accessibilityRole="button" onPress={clear} hitSlop={12} style={({ pressed }) => pressed && styles.pressed}>
            <Text style={[styles.text, styles.link, { color: d.ink }]}>{t('ai.clear')}</Text>
          </Pressable>
        </View>
      )}
      <NavRow title={t('settings.ai')} value={provider.name} onPress={() => router.push('/providers')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  keys: { flexDirection: 'row', gap: space.m },
  text: { fontFamily: font.regular, fontSize: type.label, lineHeight: 24 },
  middle: { textAlign: 'center' },
  summary: { fontFamily: font.bold, fontSize: type.body, lineHeight: 27, textAlign: 'center', paddingBottom: space.l },
  finding: { flexDirection: 'row', gap: space.m, borderTopWidth: 1, paddingVertical: 14 },
  name: { width: 116, fontFamily: font.bold, fontSize: type.label, lineHeight: 24 },
  foot: { flexDirection: 'row', gap: space.m, marginTop: -space.s },
  link: { textDecorationLine: 'underline' },
  pressed: { opacity: 0.6 },
});
