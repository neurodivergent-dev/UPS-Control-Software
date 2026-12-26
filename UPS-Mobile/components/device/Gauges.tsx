import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import { font, radius, space, useDesign } from '../../constants/design';

const BLACK = '#141414';
const ORANGE = '#D64000';
const SHADOW = '0px 4px 8px rgba(0,0,0,0.3), 0px 1px 1px rgba(0,0,0,0.25)';

/** The metal type plate, held by four rivets. */
export const TypePlate: React.FC<{ title: string; rows: [string, string][] }> = ({ title, rows }) => (
  <View style={[styles.plate, styles.metal]}>
    <LinearGradient colors={['#F1EFEA', '#CFCCC5', '#E6E3DD', '#C9C6BF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: radius }]} />
    {[{ left: 10, top: 10 }, { right: 10, top: 10 }, { left: 10, bottom: 10 }, { right: 10, bottom: 10 }].map((at, i) => (
      <Svg key={i} width={12} height={12} viewBox="0 0 12 12" style={[styles.rivet, at]}>
        <Circle cx={6} cy={6} r={5.5} fill="#8F8C86" />
        <Circle cx={5.4} cy={5.2} r={4.2} fill="#DAD7D0" />
      </Svg>
    ))}
    <Text accessibilityRole="header" style={styles.model}>{title}</Text>
    {rows.map(([name, value]) => (
      <View key={name} accessible style={styles.engraved}>
        <Text style={[styles.name, { color: BLACK }]}>{name}</Text>
        <Text style={styles.fact}>{value}</Text>
      </View>
    ))}
  </View>
);

/** A setting of the UPS as an indicator lamp. It only shows; it cannot be pressed. */
export const Lamp: React.FC<{ name: string; state: string; on: boolean }> = ({ name, state, on }) => {
  const d = useDesign();
  return (
    <View accessible accessibilityLabel={`${name}: ${state}`} style={styles.lampRow}>
      <View style={[styles.socket, { backgroundColor: d.well }]}>
        <View style={[styles.bulb, on ? { backgroundColor: d.lightStatus ? '#FFFFFF' : ORANGE, boxShadow: `0px 0px 10px ${d.lightStatus ? '#FFFFFF' : ORANGE}` } : { backgroundColor: 'rgba(0,0,0,0.35)' }]} />
      </View>
      <Text style={[styles.name, styles.flex, { color: d.ink }]}>{name}</Text>
      <Text style={[styles.lampState, { color: d.ink }]}>{state}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  name: { fontFamily: font.regular, fontSize: 18, lineHeight: 24 },
  plate: { borderRadius: radius, boxShadow: SHADOW },
  metal: { paddingHorizontal: 30, paddingVertical: 26, gap: 2 },
  rivet: { position: 'absolute' },
  model: { fontFamily: font.bold, fontSize: 28, lineHeight: 34, letterSpacing: -0.6, color: BLACK, marginBottom: space.s },
  engraved: { flexDirection: 'row', justifyContent: 'space-between', gap: space.m, borderTopWidth: 1, borderColor: 'rgba(0,0,0,0.3)', paddingVertical: 7 },
  fact: { flexShrink: 1, textAlign: 'right', fontFamily: font.bold, fontSize: 18, lineHeight: 24, color: BLACK },
  lampRow: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 46 },
  socket: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  bulb: { width: 18, height: 18, borderRadius: 9 },
  lampState: { fontFamily: font.bold, fontSize: 20, lineHeight: 26 },
});
