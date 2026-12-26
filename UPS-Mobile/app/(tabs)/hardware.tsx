import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { space } from '../../constants/design';
import { useTheme } from '../../contexts/ThemeContext';
import { useUPSData } from '../../services/upsService';
import { measure, Measurement } from '../../services/upsLimits';
import { LinkNotice } from '../../components/device/LinkNotice';
import { READING_RATIO, ReadingDial, ReadingKey } from '../../components/device/ReadingDial';
import { NavRow } from '../../components/device/NavRow';
import { Screen } from '../../components/device/Screen';

/** The title, the keys, the line to the details, the tabs and the space between them. */
const AROUND_DIAL = 470;
const MAX_DIAL = 440;

/** The time left has the dial of the first screen, so it is not repeated here. */
const PAIRS: Measurement['id'][][] = [['input', 'output'], ['frequency', 'load'], ['battery', 'temperature']];

export default function DeviceScreen() {
  const { t } = useTranslation();
  const { serverIp, upsModel } = useTheme();
  const { width, height } = useSafeAreaFrame();
  const insets = useSafeAreaInsets();
  const [chosen, setChosen] = useState<Measurement['id']>();
  const { data, isLoading, isError } = useUPSData(serverIp);
  const info = isError ? undefined : data?.workInfo;

  if (!data || !info) return <Screen title={t('tabs.device')}><LinkNotice loading={isLoading} /></Screen>;

  const readings = measure(info).filter((m) => m.id !== 'runtime');
  const by = Object.fromEntries(readings.map((m) => [m.id, m])) as Record<Measurement['id'], Measurement>;
  const outside = readings.filter((m) => m.level && m.level !== 'ok').length;
  // Until one is chosen, the dial shows what is wrong
  const shown = by[chosen ?? readings.find((m) => m.level && m.level !== 'ok')?.id ?? 'input'];
  const room = (height - insets.top - insets.bottom - AROUND_DIAL) / READING_RATIO;
  const dial = Math.min(width, MAX_DIAL, Math.max(room, width * 0.54));

  return (
    <Screen title={outside ? t('diagnostics.out', { count: outside }) : t('diagnostics.all_ok')}>
      <View style={styles.dial}><ReadingDial width={dial} m={shown} /></View>
      <View accessibilityRole="radiogroup" style={styles.keys}>
        {PAIRS.map((pair) => (
          <View key={pair[0]} style={styles.pair}>
            {pair.map((id) => <ReadingKey key={id} m={by[id]} chosen={id === shown.id} onPress={() => setChosen(id)} />)}
          </View>
        ))}
      </View>
      <NavRow title={t('hardware.about')} value={upsModel} onPress={() => router.push('/hardware-details')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  dial: { alignItems: 'center', marginHorizontal: -space.l },
  keys: { gap: space.m },
  pair: { flexDirection: 'row', gap: space.m },
});
