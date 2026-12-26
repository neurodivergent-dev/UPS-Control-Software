import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path } from 'react-native-svg';
import { font } from '../../constants/design';
import type { ReportLevel } from '../../services/aiReport';

const SIZE = 336;
const C = SIZE / 2;
const RIM = 9;
const STEP = 14.5;
const HOLE = 3.9;
/** Radius of the plate that carries the result. */
const PLATE = 88;
const FRAMES = 24;
const ORANGE = '#D64000';
const CREAM = '#ECEAE4';
const BLACK = '#151515';

const holes = (inner: number) => {
  const list: [number, number][] = inner ? [] : [[C, C]];
  for (let r = STEP; r < C - RIM - 8; r += STEP) {
    if (r < inner) continue;
    const n = Math.round((2 * Math.PI * r) / STEP);
    for (let i = 0; i < n; i++) list.push([C + r * Math.cos((i / n) * 2 * Math.PI), C + r * Math.sin((i / n) * 2 * Math.PI)]);
  }
  return list;
};
const draw = (list: [number, number][]) => list.map(([x, y]) => `M${(x - HOLE).toFixed(1)} ${y.toFixed(1)}a${HOLE} ${HOLE} 0 1 0 ${HOLE * 2} 0a${HOLE} ${HOLE} 0 1 0 ${-HOLE * 2} 0`).join('');

const ALL = holes(0);
const OPEN = draw(ALL);
const AROUND = draw(holes(PLATE + 12));
/** The holes that a voice lights. The frames join up, so the wave runs on without a jump. */
const VOICE = Array.from({ length: FRAMES }, (_, f) => {
  const turn = (f / FRAMES) * 2 * Math.PI;
  return draw(ALL.filter(([x, y]) => {
    const across = (x - C) / C;
    const swing = 0.55 * Math.abs(Math.sin(across * 7 + 1.1 + turn)) + 0.45 * Math.abs(Math.sin(across * 4 - turn));
    return Math.abs(y - C) < C * 0.72 * swing * Math.sqrt(1 - Math.abs(across));
  }));
});

interface Props {
  size: number;
  speaking: boolean;
  result?: { label: string; word: string; level: ReportLevel };
}

/** A speaker the size of the dial. Its holes light up with the voice; the result stands on a plate in the middle. */
export const Speaker: React.FC<Props> = ({ size, speaking, result }) => {
  const [frame, setFrame] = useState(0);
  const still = useReducedMotion();
  const moving = speaking && !still;
  useEffect(() => {
    if (!moving) return;
    const timer = setInterval(() => setFrame((f) => (f + 1) % FRAMES), 80);
    return () => clearInterval(timer);
  }, [moving]);

  const k = size / SIZE;
  const plate = result?.level === 'problem' ? ORANGE : CREAM;
  const print = result?.level === 'problem' ? '#FFFFFF' : '#141414';
  const grid = useMemo(() => <Path d={OPEN} fill="#3A3A3A" />, []);
  return (
    <View
      accessible={!!result}
      accessibilityLabel={result && `${result.label}: ${result.word}`}
      importantForAccessibility={result ? 'yes' : 'no-hide-descendants'}
      style={[styles.rim, { width: size, height: size, borderRadius: size / 2 }]}
    >
      <LinearGradient colors={['#F6F5F1', '#C9C6BF', '#EDEBE6']} style={[StyleSheet.absoluteFill, { borderRadius: size / 2 }]} />
      <Svg width={size} height={size} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <Circle cx={C} cy={C} r={C - RIM} fill={BLACK} />
        {result ? (
          <>
            <Path d={AROUND} fill={result.level === 'ok' ? '#E9E6DE' : ORANGE} />
            <Circle cx={C} cy={C} r={PLATE} fill={plate} />
          </>
        ) : (
          <>
            {grid}
            <Path d={VOICE[frame]} fill={ORANGE} />
          </>
        )}
      </Svg>
      {result && (
        <View style={styles.words}>
          <Text allowFontScaling={false} style={[styles.label, { color: print, fontSize: 24 * k, lineHeight: 30 * k }]}>{result.label}</Text>
          <Text allowFontScaling={false} style={[styles.word, { color: print, fontSize: (result.word.length > 5 ? 36 : result.word.length > 3 ? 46 : 62) * k, lineHeight: 72 * k }]}>{result.word}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  rim: { alignSelf: 'center', boxShadow: '0px 6px 10px rgba(0,0,0,0.34), 0px 1px 2px rgba(0,0,0,0.3)' },
  words: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: font.regular, includeFontPadding: false },
  word: { fontFamily: font.bold, letterSpacing: -1, includeFontPadding: false },
});
