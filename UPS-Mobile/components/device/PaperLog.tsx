import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { font, space, useDesign } from '../../constants/design';
import { eventKind, eventTime, findOutages, Outage } from '../../services/upsEvents';
import { formatDuration } from '../../services/format';
import type { UPSEventLog } from '../../services/upsService';

const PAPER = '#F4F2EC';
const PRINT = '#141414';
const ORANGE = '#D64000';
const RULE = 'rgba(20,20,20,0.17)';
const HOURS = [0, 6, 12, 18, 24];
/** Height of the torn edge and width of one tooth. */
const TOOTH = 8;
const pad = (n: number) => String(n).padStart(2, '0');
const clock = (at: number) => `${pad(new Date(at).getHours())}:${pad(new Date(at).getMinutes())}`;

interface Day {
  from: number;
  to: number;
  outages: Outage[];
  others: { id: string; at: number; name: string }[];
}

/** The last seven days, today first. The records can start late on the day before; then that day is added. */
const toDays = (events: UPSEventLog[], now: number): Day[] => {
  const outages = findOutages(events, now);
  const ends = new Set(outages.map((o) => o.to));
  const others = events
    .map((e) => ({ id: String(e.id), at: eventTime(e), name: e.eventName, kind: eventKind(e.eventName) }))
    .filter((e) => !Number.isNaN(e.at) && e.kind !== 'outage' && !(e.kind === 'restored' && ends.has(e.at)))
    .sort((a, b) => a.at - b.at);
  const today = new Date(now);
  const start = (ago: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - ago).getTime();
  const oldest = Math.min(now, ...outages.map((o) => o.from), ...others.map((e) => e.at));
  return Array.from({ length: oldest < start(6) ? 8 : 7 }, (_, ago) => {
    const [from, to] = [start(ago), start(ago - 1)];
    return {
      from, to,
      outages: outages.filter((o) => o.from < to && o.to > from),
      others: others.filter((e) => e.at >= from && e.at < to),
    };
  });
};

/** The hours of a day as an ink line. An outage is an orange mark on it, any other event a small tick. */
const Trace: React.FC<{ day: Day; now: number }> = ({ day, now }) => {
  const at = (time: number): `${number}%` => `${Math.max(0, Math.min(1, (time - day.from) / (day.to - day.from))) * 100}%`;
  const share = (from: number, to: number): `${number}%` => `${((Math.min(to, day.to) - Math.max(from, day.from)) / (day.to - day.from)) * 100}%`;
  return (
    <View style={styles.track}>
      {HOURS.map((h) => <View key={h} style={[styles.hour, { left: `${(h / 24) * 100}%` }]} />)}
      <View style={[styles.ink, { width: at(now) }]} />
      {day.others.map((e) => <View key={e.id} style={[styles.tick, { left: at(e.at) }]} />)}
      {day.outages.map((o) => <View key={o.from} style={[styles.mark, { left: at(o.from), width: share(o.from, o.to) }]} />)}
    </View>
  );
};

interface Props {
  events: UPSEventLog[];
  now: number;
  /** Printed below the days. */
  foot?: string;
  /** An example, marked as such, that cannot be opened. */
  sample?: boolean;
}

/** The week as a strip of recorder paper that comes out of the device. A day opens to its times. */
export const PaperLog: React.FC<Props> = ({ events, now, foot, sample = false }) => {
  const d = useDesign();
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState<number>();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const out = useSharedValue(0);
  const measured = size.height > 0;
  useEffect(() => {
    if (measured) out.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [measured, out]);
  const feed = useAnimatedStyle(() => ({ opacity: measured ? 1 : 0, transform: [{ translateY: (out.value - 1) * size.height }] }), [measured, size.height]);

  const days = toDays(events, now);
  const teeth = Math.max(1, Math.round(size.width / 12));
  const tooth = size.width / teeth;
  const edge = `M0 0H${size.width}${Array.from({ length: teeth }, (_, i) => `L${size.width - (i + 0.5) * tooth} ${TOOTH}L${size.width - (i + 1) * tooth} 0`).join('')}Z`;

  return (
    <View style={[styles.device, sample && styles.sample]}>
      <View style={[styles.slot, d.onBattery || d.paper === '#161616' ? { borderWidth: 1, borderColor: d.idle } : undefined]} />
      <View style={styles.window}>
        <Animated.View
          collapsable={false}
          onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
          style={[styles.strip, feed]}
        >
          <View style={styles.paper}>
            <View style={styles.row}>
              <View style={styles.name}>{sample && <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1} style={[styles.text, styles.bold]}>{t('events.sample')}</Text>}</View>
              <View style={[styles.track, styles.scale]}>
                {HOURS.map((h) => <Text key={h} allowFontScaling={false} style={[styles.hourText, { left: `${(h / 24) * 100}%` }]}>{h}</Text>)}
              </View>
              <View style={styles.length} />
            </View>
            {days.map((day, ago) => {
              const date = new Date(day.from);
              const total = day.outages.reduce((sum, o) => sum + Math.min(o.to, day.to) - Math.max(o.from, day.from), 0);
              const lasted = total ? formatDuration(total, i18n.language) : '';
              const opened = open === day.from;
              const long = ago === 0 ? t('events.today') : ago === 1 ? t('events.yesterday')
                : date.toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' });
              const spoken = day.outages.length ? `${t('events.outages', { count: day.outages.length })}, ${formatDuration(total, i18n.language)}` : t('events.none');
              return (
                <View key={day.from} style={[styles.day, ago > 0 && styles.ruled]}>
                  <Pressable
                    disabled={sample}
                    accessibilityRole="button"
                    accessibilityLabel={`${long}. ${spoken}`}
                    accessibilityState={{ expanded: opened }}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setOpen(opened ? undefined : day.from);
                    }}
                    style={({ pressed }) => [styles.row, styles.line, pressed && styles.pressed]}
                  >
                    <View style={styles.name}>
                      {ago === 0 ? <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1} style={[styles.text, styles.bold]}>{t('events.today')}</Text> : (
                        <>
                          <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.text}>{date.toLocaleDateString(i18n.language, { weekday: 'short' })}</Text>
                          <Text maxFontSizeMultiplier={1.1} style={[styles.text, styles.bold]}>{date.getDate()}</Text>
                        </>
                      )}
                    </View>
                    <Trace day={day} now={now} />
                    <Text numberOfLines={1} allowFontScaling={false} style={[styles.length, lasted.length > 10 && styles.longer]}>{lasted}</Text>
                  </Pressable>
                  {opened && (
                    <View style={styles.details}>
                      {day.outages.map((o) => (
                        <View key={o.from} accessible style={styles.detail}>
                          <Text style={[styles.text, styles.flex]}>{t('events.outage')}</Text>
                          <Text style={[styles.text, styles.bold]}>{o.from < day.from ? '00:00' : clock(o.from)} – {o.to > day.to ? '24:00' : o.to === now ? t('events.now') : clock(o.to)}</Text>
                        </View>
                      ))}
                      {day.others.map((e) => (
                        <View key={e.id} accessible style={styles.detail}>
                          <Text style={[styles.text, styles.flex]}>{t(`events.names.${e.name.trim().toLowerCase()}`, { defaultValue: e.name })}</Text>
                          <Text style={[styles.text, styles.bold]}>{clock(e.at)}</Text>
                        </View>
                      ))}
                      {!day.outages.length && !day.others.length && <Text style={styles.text}>{t('events.nothing')}</Text>}
                    </View>
                  )}
                </View>
              );
            })}
            {foot && <Text style={styles.foot}>{foot}</Text>}
          </View>
          <Svg width={size.width} height={TOOTH} style={styles.edge}><Path d={edge} fill={PAPER} /></Svg>
        </Animated.View>
        <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.42)', 'rgba(0,0,0,0)']} style={styles.shade} />
      </View>
    </View>
  );
};

/** A made-up week that shows people without Pro what the paper looks like. */
export const sampleEvents = (now: number): UPSEventLog[] => {
  const at = (ago: number, h: number, m: number) => {
    const day = new Date(now);
    return `${day.getFullYear()}-${day.getMonth() + 1}-${day.getDate() - ago} ${h}:${m}:0`;
  };
  return [[2, 18, 39, 'AC failure'], [2, 18, 43, 'AC recovery'], [4, 6, 39, 'AC failure'], [4, 7, 2, 'AC recovery']].map(([ago, h, m, name], id) => ({
    id: String(id), occurTime: at(ago as number, h as number, m as number), eventName: name,
  }) as unknown as UPSEventLog);
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  device: { marginHorizontal: -space.m, marginTop: -space.s },
  sample: { marginTop: 0 },
  slot: { height: 16, borderRadius: 8, backgroundColor: '#0C0C0C' },
  window: { marginTop: -8, marginHorizontal: 2, paddingHorizontal: 8, paddingBottom: 14, overflow: 'hidden' },
  strip: { width: '100%' },
  paper: { backgroundColor: PAPER, paddingHorizontal: 14, paddingTop: 22, paddingBottom: 10, boxShadow: '0px 5px 8px rgba(0,0,0,0.28)' },
  edge: { marginTop: -0.5 },
  shade: { position: 'absolute', left: 8, right: 8, top: 0, height: 20 },
  row: { flexDirection: 'row', alignItems: 'center' },
  line: { height: 62 },
  pressed: { opacity: 0.55 },
  day: { borderColor: RULE },
  ruled: { borderTopWidth: 1 },
  name: { width: 76, flexDirection: 'row', justifyContent: 'space-between', paddingRight: 10 },
  text: { fontFamily: font.regular, fontSize: 18, lineHeight: 24, color: PRINT },
  bold: { fontFamily: font.bold },
  track: { flex: 1, height: 62, justifyContent: 'center' },
  scale: { height: 24 },
  hour: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: RULE },
  hourText: { position: 'absolute', width: 30, marginLeft: -15, textAlign: 'center', fontFamily: font.regular, fontSize: 16, lineHeight: 22, color: PRINT },
  ink: { height: 5, backgroundColor: PRINT },
  tick: { position: 'absolute', width: 5, height: 17, marginLeft: -2.5, backgroundColor: PRINT },
  mark: { position: 'absolute', minWidth: 9, height: 38, borderRadius: 2, backgroundColor: ORANGE },
  length: { width: 104, paddingLeft: 8, textAlign: 'right', fontFamily: font.bold, fontSize: 20, lineHeight: 28, letterSpacing: -0.5, color: '#B83600' },
  /** From ten hours on, such as "10 h 48 min". */
  longer: { fontSize: 16 },
  details: { gap: 6, paddingBottom: 16 },
  detail: { flexDirection: 'row', gap: space.m },
  foot: { fontFamily: font.regular, fontSize: 16, lineHeight: 22, color: PRINT, opacity: 0.75, textAlign: 'center', paddingTop: 14, borderTopWidth: 1, borderColor: RULE },
});
