import React from 'react';
import { StyleSheet, View } from 'react-native';
import { space } from '../../constants/design';
import { Key } from './Key';

/** Keys side by side of which one stays down. */
export const Choice = <T extends string>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T; onChange: (id: T) => void }) => (
  <View accessibilityRole="radiogroup" style={styles.row}>
    {options.map((o) => (
      <Key key={o.id} role="radio" label={o.label} latched={o.id === value} onPress={() => onChange(o.id)} style={styles.key} />
    ))}
  </View>
);

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: space.m }, key: { flex: 1 } });
