import React, { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { font, useDesign } from '../../constants/design';

export const WIDTH = 412;
const HEIGHT = 404;
export const CX = WIDTH / 2;
const CY = 200;
const DISC = 143;
/** The dark middle of the disc. */
const HUB = 82;
/** The disc picture has room around it for the shadow. */
const PICTURE = 360;
export const RING = 155;
const AROUND = 2 * Math.PI * RING;
/** Minutes that one turn can stand for. */
const TURNS = [60, 120, 240, 480, 960, 1440, 2880];

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export const DIAL_RATIO = HEIGHT / WIDTH;

/** A line of print centred on the dial, placed by its middle. */
export const Print: React.FC<{ k: number; y: number; size: number; text: string; x?: number; color?: string; bold?: boolean; room?: number }> = ({
  k, y, size, text, x = CX, color = '#FFFFFF', bold = false, room = WIDTH,
}) => (
  <Text
    allowFontScaling={false}
    numberOfLines={1}
    adjustsFontSizeToFit
    style={[styles.text, {
      top: (y - size * 0.61) * k, left: (x - room / 2) * k, width: room * k, fontSize: size * k, lineHeight: size * 1.22 * k,
      color, fontFamily: bold ? font.bold : font.regular, letterSpacing: bold ? -size * 0.035 * k : 0,
    }]}
  >
    {text}
  </Text>
);

/** The metal disc with its finger hole and mark, turned by `turn` degrees. The first screen and the device screen share it. */
export const DialFace: React.FC<{ k: number; cy: number; turn: SharedValue<number>; alert?: boolean }> = ({ k, cy, turn, alert = false }) => {
  const wind = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  return (
    <>
      <Image
        source={require('../../assets/images/dial-disc.png')}
        fadeDuration={0}
        style={[styles.layer, { left: (CX - PICTURE / 2) * k, top: (cy - PICTURE / 2) * k, width: PICTURE * k, height: PICTURE * k }]}
      />
      {alert && <View style={[styles.layer, { left: (CX - HUB) * k, top: (cy - HUB) * k, width: HUB * 2 * k, height: HUB * 2 * k, borderRadius: HUB * k, backgroundColor: '#D64000' }]} />}
      <Animated.View style={[styles.layer, { left: (CX - DISC) * k, top: (cy - DISC) * k, width: DISC * 2 * k, height: DISC * 2 * k }, wind]}>
        <View style={[styles.layer, { left: (DISC - 3.5) * k, top: 3 * k, width: 7 * k, height: 5 * k, backgroundColor: '#D64000' }]} />
        <View style={[styles.layer, { left: (DISC - 19) * k, top: 11 * k, width: 38 * k, height: 38 * k, borderRadius: 19 * k, backgroundColor: '#B9B6AE' }]} />
        <View style={[styles.layer, { left: (DISC - 17) * k, top: 13 * k, width: 34 * k, height: 34 * k, borderRadius: 17 * k, backgroundColor: '#D9D7D0' }]} />
      </Animated.View>
    </>
  );
};

interface Props {
  width: number;
  minutes: number | null;
  /** What the minutes mean. */
  label: string;
  summary: string;
}

/** A wind-up timer: the disc stands at the minutes the battery lasts and runs back to zero during an outage. */
export const Dial: React.FC<Props> = ({ width, minutes, label, summary }) => {
  const d = useDesign();
  const { t } = useTranslation();
  const k = width / WIDTH;
  const value = Math.max(0, minutes ?? 0);
  const turn = TURNS.find((n) => value <= n) ?? TURNS[TURNS.length - 1];
  const share = Math.min(1, value / turn);
  const at = useSharedValue(share);
  useEffect(() => {
    at.value = withSpring(share, { damping: 18, stiffness: 90 });
  }, [share, at]);
  const turned = useDerivedValue(() => at.value * 360);
  const arc = useAnimatedProps(() => ({ strokeDashoffset: AROUND * (1 - Math.max(0, Math.min(1, at.value))) }));

  const mark = (i: number) => {
    const a = (i * Math.PI) / 30;
    const [x, y] = [Math.sin(a), -Math.cos(a)];
    const end = i % 5 ? 173 : 178;
    const reached = minutes !== null && i <= share * 60;
    return <Path key={i} d={`M${CX + x * 166} ${CY + y * 166}L${CX + x * end} ${CY + y * end}`} stroke={reached ? d.ink : d.idle} strokeWidth={reached ? 3 : 1.5} />;
  };
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={summary} style={{ width, height: HEIGHT * k }}>
      <Svg width={width} height={HEIGHT * k} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        {Array.from({ length: 60 }, (_, i) => mark(i))}
        <AnimatedCircle
          cx={CX} cy={CY} r={RING} fill="none" stroke={d.ink} strokeWidth={9}
          strokeDasharray={[AROUND, AROUND]} animatedProps={arc} transform={`rotate(-90 ${CX} ${CY})`}
        />
      </Svg>
      <DialFace k={k} cy={CY} turn={turned} />
      <Print k={k} y={10} size={17} text="0" color={d.ink} />
      <Print k={k} y={394} size={17} text={String(turn / 2)} color={d.ink} />
      <Print k={k} y={CY - 41} size={18} text={label} room={126} />
      <Print k={k} y={CY + 5} size={76} text={minutes === null ? '--' : String(Math.round(value))} bold room={146} />
      <Print k={k} y={CY + 51} size={18} text={t('unit.minutes_long')} room={126} />
    </View>
  );
};

/** The disc as a small sign. */
export const DialMark: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <Svg width={size} height={size} viewBox="0 0 48 48">
    <Path d="M24 4A20 20 0 1 1 5 30" fill="none" stroke={color} strokeWidth={5} />
    <Circle cx={24} cy={24} r={13} fill={color} />
  </Svg>
);

const styles = StyleSheet.create({
  text: { position: 'absolute', textAlign: 'center', includeFontPadding: false },
  layer: { position: 'absolute' },
});
