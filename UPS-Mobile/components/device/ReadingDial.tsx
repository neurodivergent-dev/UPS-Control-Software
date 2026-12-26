import React, { useEffect } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { alertKey, cream, font, useDesign } from '../../constants/design';
import { schemes } from '../../constants/schemes';
import { show } from '../../services/format';
import type { Measurement } from '../../services/upsLimits';
import { CX, DialFace, Print, RING, WIDTH } from './Dial';
import { Key } from './Key';

const HEIGHT = 350;
const CY = 184;
/** The scale runs from lower left to lower right. */
const LEAN = 135;
const MARKS = 54;

export const READING_RATIO = HEIGHT / WIDTH;

const angleOf = (m: Measurement, v: number) => (Math.max(0, Math.min(1, (v - m.range.min) / (m.range.max - m.range.min))) * 2 - 1) * LEAN;
const point = (r: number, degrees: number) => {
  const a = (degrees * Math.PI) / 180;
  return [CX + r * Math.sin(a), CY - r * Math.cos(a)];
};
const wrong = (m: Measurement) => m.level !== null && m.level !== 'ok';

/** The texts of a reading: its name, its value and, when it is not normal, what is wrong. */
const useWords = (m: Measurement) => {
  const { t, i18n } = useTranslation();
  const noMains = (m.id === 'input' || m.id === 'frequency') && m.value !== null && m.value < 1;
  const number = show(m.value, noMains ? 0 : m.decimals, i18n.language);
  const bare = m.unit === '%' && m.value !== null ? t('unit.percent', { value: number }) : number;
  const value = m.unit === '%' ? bare : `${number}\u00A0${m.unit}`;
  const state = m.level === null ? t('diagnostics.missing') : noMains ? t('diagnostics.cut')
    : m.level === 'ok' ? '' : t(`diagnostics.level.${m.side}_${m.level}`);
  return {
    name: t(`diagnostics.short.${m.id}`), bare, value,
    below: state || t(`diagnostics.units.${m.unit === '%' ? m.id : m.unit}`),
    spoken: `${t(`diagnostics.names.${m.id}`)}: ${value}. ${state || t('diagnostics.level.ok')}`,
  };
};

/** The dial of the first screen as a meter: the disc turns to the chosen reading and the thick line is its normal range. */
export const ReadingDial: React.FC<{ m: Measurement; width: number }> = ({ m, width }) => {
  const d = useDesign();
  const w = useWords(m);
  const k = width / WIDTH;
  const target = m.value === null ? -LEAN : angleOf(m, m.value);
  const turn = useSharedValue(-LEAN);
  useEffect(() => {
    turn.value = withSpring(target, { damping: 16, stiffness: 90 });
  }, [target, turn]);
  const [from, to] = m.range.ok.map((v) => angleOf(m, v));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={w.spoken} accessibilityLiveRegion="polite" style={{ width, height: HEIGHT * k }}>
      <Svg width={width} height={HEIGHT * k} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        {Array.from({ length: MARKS + 1 }, (_, i) => {
          const a = -LEAN + (i * LEAN * 2) / MARKS;
          const normal = a >= from - 0.01 && a <= to + 0.01;
          return <Path key={i} d={`M${point(166, a).join(' ')}L${point(i % 9 ? 173 : 179, a).join(' ')}`} stroke={normal ? d.ink : d.idle} strokeWidth={normal ? 3 : 1.5} />;
        })}
        <Path d={`M${point(RING, from).join(' ')}A${RING} ${RING} 0 ${to - from > 180 ? 1 : 0} 1 ${point(RING, to).join(' ')}`} fill="none" stroke={d.ink} strokeWidth={9} />
      </Svg>
      <DialFace k={k} cy={CY} turn={turn} alert={wrong(m)} />
      <Print k={k} x={point(166, -LEAN)[0] - 6} y={CY + 137} size={18} text={String(m.range.min)} color={d.ink} room={60} />
      <Print k={k} x={point(166, LEAN)[0] + 6} y={CY + 137} size={18} text={String(m.range.max)} color={d.ink} room={60} />
      <Print k={k} y={CY - 39} size={20} text={w.name} room={120} />
      <Print k={k} y={CY + 5} size={56} text={w.bare} bold room={150} />
      <Print k={k} y={CY + 48} size={18} text={w.below} room={118} />
    </View>
  );
};

/** Turns the dial to its reading. Orange when the reading is not normal, cream while the dial shows it. */
export const ReadingKey: React.FC<{ m: Measurement; chosen: boolean; onPress: () => void }> = ({ m, chosen, onPress }) => {
  const d = useDesign();
  const w = useWords(m);
  const { width } = useWindowDimensions();
  // One size for all six keys, so that a long name does not make one of them look different
  const k = Math.min(1, width / 411);
  const alert = wrong(m);
  return (
    <Key
      role="radio"
      label={w.spoken}
      latched={chosen}
      paint={chosen ? cream : alert ? alertKey : d.plain}
      outlined={alert && !chosen && d.paper === schemes.orange.body}
      height={58}
      onPress={onPress}
      style={styles.key}
    >
      {(color) => (
        <View style={styles.row}>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.05} style={[styles.name, { color, fontSize: 18 * k }]}>{w.name}</Text>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.05} style={[styles.value, { color: chosen && alert ? '#C23A00' : color, fontSize: 21 * k }]}>{w.value}</Text>
        </View>
      )}
    </Key>
  );
};

const styles = StyleSheet.create({
  key: { flex: 1 },
  row: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  name: { flexShrink: 1, fontFamily: font.regular },
  value: { fontFamily: font.bold, letterSpacing: -0.5 },
});
