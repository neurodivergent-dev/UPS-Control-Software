import React from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { font, space, stroke, type, useDesign } from '../../constants/design';
import { Key } from './Key';

interface Props {
  title?: string;
  /** Sits at the right end of the title row. */
  action?: React.ReactNode;
  /** Puts a key before the title that leads back. */
  back?: boolean;
  /** True for screens without the tab bar below them. */
  bare?: boolean;
  children: React.ReactNode;
}

/** The body of a screen: status bar, title and a scrolling column that keeps text fields above the keyboard. */
export const Screen: React.FC<Props> = ({ title, action, back, bare, children }) => {
  const d = useDesign();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  return (
    <View style={[styles.flex, { backgroundColor: d.paper, paddingTop: insets.top }]}>
      <StatusBar barStyle={d.lightStatus ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />
      <KeyboardAwareScrollView
        bottomOffset={space.xl}
        contentContainerStyle={[styles.content, bare && { paddingBottom: insets.bottom + space.l }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {(title || action) && (
          <View style={styles.head}>
            {back && (
              <Key label={t('chat.back')} height={52} onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/settings'))} style={styles.back}>
                {(color) => <ChevronLeft size={24} color={color} />}
              </Key>
            )}
            <Text accessibilityRole="header" style={[styles.title, { color: d.ink }]}>{title ?? ''}</Text>
            {action}
          </View>
        )}
        {children}
      </KeyboardAwareScrollView>
    </View>
  );
};

/** A part of a screen under its own heading. */
export const Section: React.FC<{ title?: string; children: React.ReactNode }> = ({ title, children }) => {
  const d = useDesign();
  return (
    <View style={styles.section}>
      {title && <Text accessibilityRole="header" style={[styles.heading, { color: d.ink }]}>{title}</Text>}
      {children}
    </View>
  );
};

/** A name and its value on one ruled line. The big one is for the readings of the first screen. */
export const Row: React.FC<{ name: string; value: string; big?: boolean; last?: boolean }> = ({ name, value, big, last }) => {
  const d = useDesign();
  return (
    <View accessible style={[styles.row, { borderColor: d.idle }, last && styles.last]}>
      <Text maxFontSizeMultiplier={big ? 1.2 : undefined} style={[styles.name, big && styles.bigName, { color: d.ink }]}>{name}</Text>
      <Text maxFontSizeMultiplier={big ? 1.2 : undefined} style={[styles.value, big && styles.bigValue, { color: d.ink }]}>{value}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: space.l, paddingTop: space.s, paddingBottom: space.l, gap: space.l },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 54 },
  back: { width: 52 },
  title: { flex: 1, fontFamily: font.bold, fontSize: type.title, lineHeight: 42, letterSpacing: -0.8 },
  section: { paddingTop: space.s, gap: space.m },
  heading: { fontFamily: font.bold, fontSize: 24, lineHeight: 32, letterSpacing: -0.4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.l, minHeight: 42, borderBottomWidth: 1 },
  last: { borderBottomWidth: 0 },
  name: { flexShrink: 1, fontFamily: font.regular, fontSize: type.label, lineHeight: 24, paddingVertical: 6 },
  value: { flexShrink: 1, textAlign: 'right', fontFamily: font.bold, fontSize: 18, lineHeight: 24, paddingVertical: 6 },
  bigName: { fontSize: 22, lineHeight: 28 },
  bigValue: { fontSize: 26, lineHeight: 30, letterSpacing: -0.5 },
});
