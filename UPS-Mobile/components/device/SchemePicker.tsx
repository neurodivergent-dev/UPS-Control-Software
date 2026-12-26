import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Lock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { font, space, radius, stroke, type, useDesign } from '../../constants/design';
import { SchemeId, schemes } from '../../constants/schemes';
import { DialMark } from './Dial';
import { useTheme } from '../../contexts/ThemeContext';
import { useSubscription } from '../../contexts/SubscriptionContext';

/** One swatch for each body colour. A locked one opens the Pro screen. */
export const SchemePicker: React.FC = () => {
  const d = useDesign();
  const { t } = useTranslation();
  const { scheme, setScheme } = useTheme();
  const { isPro } = useSubscription();
  return (
    <View accessibilityRole="radiogroup" style={styles.grid}>
      {(Object.keys(schemes) as SchemeId[]).map((id) => {
        const { body, print } = schemes[id];
        const locked = schemes[id].pro && !isPro;
        const chosen = id === scheme;
        const name = t(`settings.schemes.${id}`);
        return (
          <Pressable
            key={id}
            accessibilityRole="radio"
            accessibilityLabel={locked ? `${name}, Pro` : name}
            accessibilityState={{ checked: chosen }}
            onPress={() => {
              Haptics.selectionAsync();
              if (locked) router.push('/paywall');
              else setScheme(id);
            }}
            style={({ pressed }) => [styles.item, pressed && { opacity: 0.6 }]}
          >
            <View style={[styles.swatch, { backgroundColor: body, borderColor: chosen ? d.ink : d.idle, borderWidth: chosen ? 4 : stroke }]}>
              {locked ? <Lock size={20} color={print} /> : <DialMark size={36} color={print} />}
            </View>
            <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3} style={[styles.name, { color: d.ink, fontFamily: chosen ? font.bold : font.regular }]}>{name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.m, marginHorizontal: -space.xs },
  item: { width: '25%', paddingHorizontal: space.xs, gap: space.xs },
  swatch: { height: 64, borderRadius: radius, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: type.small, lineHeight: 20 },
});
