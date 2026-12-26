import React, { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { radius, space, type, useDesign } from '../../constants/design';
import { FIREWALL_CMD } from '../../services/upsService';
import { Key } from './Key';

/** The Windows command that opens the ViewPower port, with a copy key. */
export const FirewallCommand: React.FC = () => {
  const d = useDesign();
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 3000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    await Clipboard.setStringAsync(FIREWALL_CMD);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
  };

  return (
    <>
      <Text selectable style={[styles.command, { color: d.ink, backgroundColor: d.well }]}>{FIREWALL_CMD}</Text>
      <Key label={copied ? t('unit.copied') : t('unit.copy')} onPress={copy} />
    </>
  );
};

const styles = StyleSheet.create({
  command: { fontFamily: 'SpaceMono', fontSize: type.small, lineHeight: 20, padding: space.m, borderRadius: radius, marginVertical: space.s },
});
