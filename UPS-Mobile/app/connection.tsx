import React, { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { font, type, useDesign } from '../constants/design';
import { useTheme } from '../contexts/ThemeContext';
import { testUPSConnection } from '../services/upsService';
import { Field } from '../components/device/Field';
import { FirewallCommand } from '../components/device/FirewallCommand';
import { Key } from '../components/device/Key';
import { Screen, Section } from '../components/device/Screen';

/** Dedicated screen for UPS server address, model name, topology, and connection test. */
export default function ConnectionScreen() {
  const d = useDesign();
  const { t } = useTranslation();
  const { serverIp, setServerIp, upsModel, setUpsModel, upsTopology, setUpsTopology } = useTheme();
  const [ip, setIp] = useState(serverIp);
  const [model, setModel] = useState(upsModel);
  const [topology, setTopology] = useState(upsTopology);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; port: string } | null>(null);

  useEffect(() => setModel(upsModel), [upsModel]);

  const save = async () => {
    const address = ip.trim();
    setIp(address);
    setServerIp(address);
    setUpsModel(model.trim());
    setUpsTopology(topology.trim());
    setTesting(true);
    setResult(null);
    const { success, portName } = await testUPSConnection(address);
    Haptics.notificationAsync(success ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
    setResult({ ok: success, port: portName ?? address });
    setTesting(false);
  };

  return (
    <Screen back title={t('settings.connection')}>
      <Section>
        <Field
          label={t('settings.ip')}
          hint={t('settings.ip_hint')}
          placeholder="192.168.1.100"
          value={ip}
          onChangeText={(v) => {
            setIp(v);
            setResult(null);
          }}
          keyboardType="url"
        />
        <Field label={t('settings.model')} value={model} onChangeText={setModel} />
        <Field label={t('settings.topology')} value={topology} onChangeText={setTopology} />
        <Key accent label={t('settings.save')} busy={testing} disabled={!ip.trim()} onPress={save} />
        {result && (
          <Text accessibilityLiveRegion="polite" style={[styles.text, { color: d.ink }]}>
            {result.ok ? t('settings.link_ok', { port: result.port }) : t('settings.link_bad')}
          </Text>
        )}
        {result && !result.ok && <FirewallCommand />}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: font.regular, fontSize: type.label, lineHeight: 24 },
});
