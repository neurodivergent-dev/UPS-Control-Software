import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { font, radius, space, type, useDesign } from '../../constants/design';
import { useTheme } from '../../contexts/ThemeContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { isOnBattery, isTestRunning, isUPSOperational, modeKey, useUPSData, useUPSLogs } from '../../services/upsService';
import { useOnMobileData } from '../../services/useAutoReconnect';
import { findOutages } from '../../services/upsEvents';
import { formatDuration, show } from '../../services/format';
import { reading } from '../../services/upsLimits';
import { ControlDeck } from '../../components/device/ControlDeck';
import { Dial, DIAL_RATIO } from '../../components/device/Dial';
import { FirewallCommand } from '../../components/device/FirewallCommand';
import { Key } from '../../components/device/Key';
import { Row, Screen } from '../../components/device/Screen';

/** Wider than this the dial only gets clumsy. */
const MAX_DIAL = 480;
/** The state line, the readings, the keys, the tabs and the space between them. */
const AROUND_DIAL = 452;

/** What to check when the UPS computer cannot be reached. */
const NoLink: React.FC<{ ip: string; busy: boolean; onRetry: () => void }> = ({ ip, busy, onRetry }) => {
  const d = useDesign();
  const { t } = useTranslation();
  const mobile = useOnMobileData();
  return (
    <View style={styles.noLink}>
      <Text accessibilityRole="header" style={[styles.heading, { color: d.ink }]}>{mobile ? t('unit.mobile') : t('unit.unreachable', { ip })}</Text>
      {mobile && <Text style={[styles.lead, { color: d.ink }]}>{t('unit.mobile_text')}</Text>}
      <View style={styles.keys}>
        <Key accent label={t('unit.reconnect')} busy={busy} onPress={onRetry} style={styles.flex} />
        <Key label={t('unit.change_ip')} onPress={() => router.push('/connection')} style={styles.flex} />
      </View>
      {!mobile && [1, 2, 3, 4].map((n) => (
        <View key={n} style={[styles.step, { borderColor: d.idle }]}>
          <Text style={[styles.stepNumber, { color: d.ink }]}>{n}</Text>
          <View style={styles.flex}>
            <Text style={[styles.strong, { color: d.ink }]}>{t(`unit.steps.${n}.title`)}</Text>
            <Text style={[styles.text, { color: d.sub }]}>{t(`unit.steps.${n}.text`)}</Text>
            {n === 3 && <FirewallCommand />}
          </View>
        </View>
      ))}
    </View>
  );
};

export default function NowScreen() {
  const d = useDesign();
  const { t, i18n } = useTranslation();
  const { width, height } = useSafeAreaFrame();
  const insets = useSafeAreaInsets();
  const { serverIp, upsModel, setUpsModel } = useTheme();
  const { isPro } = useSubscription();
  const { data, isLoading, isError, refetch, isFetching } = useUPSData(serverIp);
  const { data: events, refetch: readEvents } = useUPSLogs(serverIp, isPro);
  const mobile = useOnMobileData();
  const info = data?.workInfo;
  const deviceName = info?.deviceName?.trim();

  useEffect(() => {
    if (deviceName && deviceName !== upsModel) setUpsModel(deviceName);
  }, [deviceName, upsModel, setUpsModel]);

  // A change of supply is a new event, so the time since then is read at once
  const running = info?.workMode;
  const last = useRef(running);
  useEffect(() => {
    if (isPro && last.current && running && last.current !== running) readEvents();
    if (running) last.current = running;
  }, [running, isPro, readEvents]);

  if (!info) {
    return (
      <Screen>
        {isLoading ? (
          <View style={styles.connecting}>
            <ActivityIndicator color={d.ink} />
            <Text style={[styles.text, { color: d.sub }]}>{t('unit.connecting', { ip: serverIp })}</Text>
          </View>
        ) : (
          <NoLink ip={serverIp} busy={isFetching} onRetry={() => refetch()} />
        )}
      </Screen>
    );
  }

  const onBattery = !isError && isOnBattery(info.workMode);
  const feeding = !isError && isUPSOperational(info.workMode);
  const key = modeKey(info.workMode);
  const state = isError ? t('unit.modes.none') : key ? t(`unit.modes.${key}`) : info.workMode;

  // The history covers a week, so an older outage is not known
  const now = Date.now();
  const outage = events && !isTestRunning(info.workMode) ? findOutages(events, now).pop() : undefined;
  const since = !events || !feeding ? ''
    : onBattery ? (outage?.to === now ? formatDuration(now - outage.from, i18n.language) : '')
      : outage ? (outage.to === now ? '' : t('unit.last_outage', { duration: formatDuration(now - outage.to, i18n.language) }))
        : t('unit.quiet_week');

  const percent = (value?: string | number) => {
    const n = reading(value);
    return n === null ? '--' : t('unit.percent', { value: Math.round(n) });
  };
  const input = reading(info.inputVoltage);
  const minutes = reading(info.batteryRemainTime);
  const label = t(onBattery ? 'unit.left' : 'unit.if_cut');

  // Shrinks a little so that the keys stay in view; on very short screens the page scrolls instead
  const room = (height - insets.top - insets.bottom - AROUND_DIAL) / DIAL_RATIO;
  const dial = Math.min(width, MAX_DIAL, Math.max(room, width * 0.54));
  return (
    <Screen>
      <View style={styles.page}>
        <View style={styles.top}>
          <Text accessibilityLiveRegion="polite" style={[styles.state, { color: d.ink }]}>{state}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.since, { color: d.ink }]}>{since}</Text>
        </View>
        {isError && (
          <View style={styles.stale}>
            <Text style={[styles.text, styles.flex, { color: d.ink }]}>{t(mobile ? 'unit.stale_mobile' : 'unit.stale')}</Text>
            <Key accent label={t('unit.reconnect')} busy={isFetching} onPress={() => refetch()} />
          </View>
        )}
        {!!info.warnings?.length && (
          <View style={[styles.warnings, { backgroundColor: d.ink }]}>
            {info.warnings.map((w) => <Text key={w} style={[styles.strong, { color: d.paper }]}>{w}</Text>)}
          </View>
        )}
        <View style={styles.dial}>
          <Dial width={dial} minutes={minutes} label={label} summary={`${label} ${minutes ?? '--'} ${t('unit.minutes_long')}`} />
        </View>
        <View>
          <Row big name={t('unit.input')} value={`${show(input, input ? 1 : 0, i18n.language)} V`} />
          <Row big name={t('unit.battery')} value={percent(info.batteryCapacity)} />
          <Row big name={t('unit.load')} value={percent(info.outputLoadPercent)} />
          <Row big last name={t('unit.output')} value={`${show(reading(info.outputVoltage), 0, i18n.language)} V`} />
        </View>
        <View style={styles.space} />
        <ControlDeck ip={serverIp} workMode={info.workMode} buzzerOn={!!info.buzzerCtrl} linked={!isError} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { flexGrow: 1, gap: space.m, marginBottom: -space.l },
  space: { flex: 1 },
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: space.m, paddingTop: space.s },
  state: { fontFamily: font.bold, fontSize: 22, lineHeight: 30, letterSpacing: -0.3 },
  since: { flex: 1, textAlign: 'right', fontFamily: font.regular, fontSize: 18, lineHeight: 28 },
  dial: { alignItems: 'center', marginHorizontal: -space.l },
  text: { fontFamily: font.regular, fontSize: type.label, lineHeight: 24 },
  lead: { fontFamily: font.regular, fontSize: type.body, lineHeight: 28 },
  strong: { fontFamily: font.bold, fontSize: type.label, lineHeight: 24 },
  stale: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  warnings: { borderRadius: radius, paddingHorizontal: space.m, paddingVertical: space.m },
  connecting: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.m },
  noLink: { gap: space.l, paddingTop: space.s },
  heading: { fontFamily: font.bold, fontSize: type.title, lineHeight: 42, letterSpacing: -0.8 },
  keys: { flexDirection: 'row', gap: space.m },
  step: { flexDirection: 'row', gap: space.m, borderTopWidth: 1, paddingTop: space.m },
  stepNumber: { width: 28, fontFamily: font.bold, fontSize: type.title, lineHeight: 40 },
});
