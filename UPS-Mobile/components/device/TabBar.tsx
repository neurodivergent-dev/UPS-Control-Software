import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { font, space, type, useDesign } from '../../constants/design';
import { TabIcon } from './TabIcon';

/** The tabs as printed signs with their names; the open one is printed in reverse. */
export const TabBar: React.FC<BottomTabBarProps> = ({ state, descriptors, navigation }) => {
  const d = useDesign();
  const insets = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={[styles.bar, { backgroundColor: d.paper, paddingBottom: insets.bottom + space.xs }]}>
      {state.routes.map((route, index) => {
        const { title = route.name } = descriptors[route.key].options;
        const focused = index === state.index;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={title}
            accessibilityState={{ selected: focused }}
            onPress={() => {
              Haptics.selectionAsync();
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
            }}
            style={styles.tab}
          >
            <View collapsable={false} style={[styles.sign, focused && { backgroundColor: d.ink }]}>
              <TabIcon route={route.name} color={focused ? d.paper : d.ink} />
            </View>
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.15}
              style={[styles.label, { color: d.ink }, focused && styles.open]}
            >
              {title}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', paddingHorizontal: space.m },
  tab: { flex: 1, alignItems: 'center', gap: 3, paddingTop: space.s, paddingBottom: space.xs },
  sign: { width: 56, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: font.regular, fontSize: 16, lineHeight: 22 },
  open: { fontFamily: font.bold },
});
