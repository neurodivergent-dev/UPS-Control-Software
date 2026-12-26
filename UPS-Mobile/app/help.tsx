import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { font, type, useDesign } from '../constants/design';
import { Drawer } from '../components/device/Drawer';
import { Screen } from '../components/device/Screen';

/** The questions as a short list; each one folds out its answer. */
export default function HelpScreen() {
  const d = useDesign();
  const { t } = useTranslation();
  const questions = t('settings.faq', { returnObjects: true }) as { q: string; a: string }[];
  return (
    <Screen bare back title={t('settings.help')}>
      <View>
        {questions.map(({ q, a }) => (
          <Drawer key={q} title={q}>
            <Text selectable style={[styles.answer, { color: d.ink }]}>{a}</Text>
          </Drawer>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ answer: { fontFamily: font.regular, fontSize: type.label, lineHeight: 26 } });
