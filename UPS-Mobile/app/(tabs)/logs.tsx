import React from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { font, space, type, useDesign } from '../../constants/design';
import { useTheme } from '../../contexts/ThemeContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { useUPSLogs } from '../../services/upsService';
import { findOutages } from '../../services/upsEvents';
import { formatDuration } from '../../services/format';
import { Key } from '../../components/device/Key';
import { Screen } from '../../components/device/Screen';
import { PaperLog, sampleEvents } from '../../components/device/PaperLog';

export default function HistoryScreen() {
  const d = useDesign();
  const { t, i18n } = useTranslation();
  const { serverIp } = useTheme();
  const { isPro } = useSubscription();
  const { data: events, isError, isFetching, refetch } = useUPSLogs(serverIp, isPro);
  const text = [styles.text, { color: d.sub }];

  const now = Date.now();
  if (!isPro) {
    return (
      <Screen title={t('events.locked')}>
        <Text style={text}>{t('events.locked_text')}</Text>
        <Key accent label={t('events.unlock')} onPress={() => router.push('/paywall')} />
        <PaperLog sample events={sampleEvents(now)} now={now} />
      </Screen>
    );
  }
  if (!events) {
    return (
      <Screen title={isError ? t('events.error') : t('events.loading')}>
        {isError ? <Key accent label={t('events.retry')} busy={isFetching} onPress={() => refetch()} /> : <ActivityIndicator color={d.ink} />}
      </Screen>
    );
  }

  const outages = findOutages(events, now);
  const total = outages.reduce((sum, o) => sum + o.to - o.from, 0);
  return (
    <Screen title={outages.length ? t('events.outages', { count: outages.length }) : t('events.none')}>
      <Text style={[text, styles.lead]}>
        {outages.length ? t('events.total', { duration: formatDuration(total, i18n.language) }) : t('events.week')}
      </Text>
      <PaperLog events={events} now={now} foot={t('events.hint')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: font.regular, fontSize: type.label, lineHeight: 24 },
  lead: { marginTop: -space.l },
});
