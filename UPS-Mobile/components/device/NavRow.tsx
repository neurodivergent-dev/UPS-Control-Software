import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ChevronRight } from 'lucide-react-native';
import { font, space, type, useDesign } from '../../constants/design';

/** A ruled line that opens another page. */
export const NavRow: React.FC<{ title: string; value?: string; onPress: () => void }> = ({ title, value, onPress }) => {
  const d = useDesign();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${title}, ${value}` : title}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [styles.row, { borderColor: d.idle }, pressed && styles.pressed]}
    >
      <Text style={[styles.title, { color: d.ink }]}>{title}</Text>
      <View style={styles.end}>
        {!!value && <Text numberOfLines={1} style={[styles.value, { color: d.ink }]}>{value}</Text>}
        <ChevronRight size={24} strokeWidth={2.5} color={d.ink} />
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.m, minHeight: 60, borderTopWidth: 1, paddingVertical: space.s },
  pressed: { opacity: 0.6 },
  title: { flexShrink: 0, fontFamily: font.bold, fontSize: type.body, lineHeight: 28 },
  end: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: space.s },
  value: { flexShrink: 1, fontFamily: font.regular, fontSize: 18, lineHeight: 24 },
});
