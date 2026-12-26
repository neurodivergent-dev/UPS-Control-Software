import React from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { font, KeyPaint, radius, type, useDesign } from '../../constants/design';

/** The moulded cap of a key. Pressed, it sits lower and loses its shadow. */
export const Cap: React.FC<{ paint: KeyPaint; pressed?: boolean; dim?: boolean; children?: React.ReactNode; style?: StyleProp<ViewStyle> }> = ({ paint, pressed, dim, children, style }) => (
  // Never flattened: a press would otherwise move the views inside to another parent, which crashes when the page closes at that moment
  <View collapsable={false} style={[styles.cap, { backgroundColor: paint.bottom, boxShadow: pressed ? '0px 1px 1px rgba(0,0,0,0.35)' : '0px 4px 7px rgba(0,0,0,0.32), 0px 1px 1px rgba(0,0,0,0.25)' }, pressed && styles.down, style]}>
    <LinearGradient colors={pressed ? [paint.bottom, paint.bottom] : [paint.top, paint.bottom]} style={[StyleSheet.absoluteFill, styles.face]} />
    <View collapsable={false} style={[styles.inside, dim && styles.dim]}>{children}</View>
  </View>
);

interface KeyProps {
  onPress: () => void;
  /** Always read by screen readers; shown when there are no children. */
  label: string;
  /** Gets the colour to draw with. */
  children?: (color: string) => React.ReactNode;
  /** The chosen one of a group. */
  latched?: boolean;
  /** The main action of the screen. */
  accent?: boolean;
  /** A printed line around the cap, for a key in the colour of the body. */
  outlined?: boolean;
  /** Instead of the usual colours. */
  paint?: KeyPaint;
  disabled?: boolean;
  busy?: boolean;
  height?: number;
  role?: 'button' | 'radio';
  style?: StyleProp<ViewStyle>;
}

export const Key: React.FC<KeyProps> = ({
  onPress, label, children, latched = false, accent = false, paint: own, outlined = false, disabled = false, busy = false, height = 56, role = 'button', style,
}) => {
  const d = useDesign();
  const paint = own ?? (accent || latched ? d.main : d.plain);
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
      disabled={disabled || busy}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy, ...(role === 'radio' && { checked: latched }) }}
      style={style}
    >
      {({ pressed }) => (
        <Cap paint={paint} pressed={pressed} dim={disabled} style={[{ minHeight: height }, outlined && { outlineWidth: 2, outlineColor: d.ink, outlineStyle: 'solid' }]}>
          {busy ? <ActivityIndicator color={paint.print} /> : children?.(paint.print) ?? (
            <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.4} style={[styles.label, { color: paint.print }]}>{label}</Text>
          )}
        </Cap>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  cap: { flexGrow: 1, borderRadius: radius, justifyContent: 'center' },
  down: { transform: [{ translateY: 2 }] },
  face: { borderRadius: radius, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  inside: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  dim: { opacity: 0.5 },
  label: { fontFamily: font.bold, fontSize: type.body },
});
