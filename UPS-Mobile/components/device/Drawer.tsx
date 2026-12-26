import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Minus, Plus } from 'lucide-react-native';
import { font, space, stroke, type, useDesign } from '../../constants/design';

/** A ruled line that folds out what is below it. */
export const Drawer: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const d = useDesign();
  const [open, setOpen] = useState(false);
  const Icon = open ? Minus : Plus;
  return (
    <View style={[styles.drawer, { borderColor: d.idle }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={styles.head}>
        <Text style={[styles.title, { color: d.ink }]}>{title}</Text>
        <Icon size={22} strokeWidth={2.5} color={d.ink} />
      </Pressable>
      {open && <View style={styles.content}>{children}</View>}
    </View>
  );
};

const styles = StyleSheet.create({
  drawer: { borderTopWidth: stroke },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 56, paddingVertical: space.s },
  title: { flex: 1, fontFamily: font.bold, fontSize: type.body, lineHeight: 26 },
  content: { paddingBottom: space.m },
});
