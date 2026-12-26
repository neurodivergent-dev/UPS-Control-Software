import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { font, space, type, useDesign } from '../../constants/design';
import { Key } from './Key';

/** Shown in place of the readings while there are none. The Monitor screen holds the full help. */
export const LinkNotice: React.FC<{ loading: boolean }> = ({ loading }) => {
  const d = useDesign();
  const { t } = useTranslation();
  if (loading) {
    return (
      <View style={styles.waiting}>
        <ActivityIndicator color={d.ink} />
        <Text style={[styles.text, { color: d.sub }]}>{t('link.waiting')}</Text>
      </View>
    );
  }
  return (
    <>
      <Text style={[styles.text, { color: d.ink }]}>{t('link.none')}</Text>
      <Key accent label={t('link.open')} onPress={() => router.navigate('/(tabs)')} />
    </>
  );
};

const styles = StyleSheet.create({
  waiting: { alignItems: 'center', gap: space.m, paddingVertical: space.xl },
  text: { fontFamily: font.regular, fontSize: type.body, lineHeight: 26 },
});
