import React, { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { font, OutagePreview, space, type, useDesign } from '../constants/design';
import { useTheme } from '../contexts/ThemeContext';
import { testUPSConnection } from '../services/upsService';
import { Dial } from '../components/device/Dial';
import { AIProviderSelector } from '../components/ai/AIProviderSelector';
import { Field } from '../components/device/Field';
import { FirewallCommand } from '../components/device/FirewallCommand';
import { Key } from '../components/device/Key';
import { Screen } from '../components/device/Screen';

const STEPS = ['welcome', 'connect', 'ai'] as const;

/** Owns the pretended outage, so that everything below it is drawn in the outage colour. */
export default function OnboardingScreen() {
  const [cut, setCut] = useState(false);
  return <OutagePreview.Provider value={cut}><Steps cut={cut} setCut={setCut} /></OutagePreview.Provider>;
}

const Steps: React.FC<{ cut: boolean; setCut: (cut: boolean) => void }> = ({ cut, setCut }) => {
  const { width } = useWindowDimensions();
  const d = useDesign();
  const { t } = useTranslation();
  const { serverIp, setServerIp } = useTheme();
  const [step, setStep] = useState(0);
  const [ip, setIp] = useState(serverIp);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; port: string } | null>(null);
  const name = STEPS[step];
  const last = step === STEPS.length - 1;

  const test = async () => {
    setTesting(true);
    setResult(null);
    const { success, portName } = await testUPSConnection(ip.trim());
    Haptics.notificationAsync(success ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
    setResult({ ok: success, port: portName ?? ip.trim() });
    setTesting(false);
  };

  const next = async () => {
    if (name === 'connect' && ip.trim()) setServerIp(ip.trim());
    setCut(false);
    if (!last) {
      setStep(step + 1);
      return;
    }
    await AsyncStorage.setItem('HAS_COMPLETED_ONBOARDING', 'true');
    router.replace('/(tabs)');
  };

  return (
    // A new key starts every step at the top
    <Screen key={name} bare>
      <Text style={[styles.text, { color: d.sub }]}>{t('onboarding.step', { step: step + 1, total: STEPS.length })}</Text>
      <Text accessibilityRole="header" style={[styles.title, { color: d.ink }]}>{t(`onboarding.${name}.title`)}</Text>
      <Text style={[styles.lead, { color: d.sub }]}>{t(`onboarding.${name}.text`)}</Text>

      {name === 'welcome' && (
        <View style={styles.device}>
          <Dial
            width={Math.min(width - space.l * 2, 340)}
            minutes={cut ? 39 : 42}
            label={t(cut ? 'unit.left' : 'unit.if_cut')}
            summary={t(cut ? 'unit.modes.battery' : 'unit.modes.line')}
          />
          <Key label={t(cut ? 'onboarding.welcome.restore' : 'onboarding.welcome.cut')} onPress={() => setCut(!cut)} style={styles.wideKey} />
        </View>
      )}

      {name === 'connect' && (
        <View style={styles.form}>
          <Field label={t('settings.ip')} hint={t('onboarding.connect.hint')} placeholder="192.168.1.100" value={ip} onChangeText={(v) => { setIp(v); setResult(null); }} keyboardType="url" />
          <Key label={t('onboarding.connect.test')} busy={testing} disabled={!ip.trim()} onPress={test} />
          {result && (
            <Text accessibilityLiveRegion="polite" style={[styles.text, { color: d.ink }]}>
              {result.ok ? t('settings.link_ok', { port: result.port }) : t('settings.link_bad')}
            </Text>
          )}
          {result && !result.ok && <FirewallCommand />}
        </View>
      )}

      {name === 'ai' && <AIProviderSelector />}

      <View style={styles.space} />
      <View style={styles.keys}>
        {step > 0 && <Key label={t('onboarding.back')} onPress={() => setStep(step - 1)} style={styles.flex} />}
        <Key accent label={t(last ? 'onboarding.start' : name === 'connect' && !result?.ok ? 'onboarding.later' : 'onboarding.next')} onPress={next} style={styles.wide} />
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wide: { flex: 2 },
  space: { flex: 1 },
  title: { fontFamily: font.bold, fontSize: type.title, lineHeight: 42, letterSpacing: -0.8, marginTop: -space.m },
  lead: { fontFamily: font.regular, fontSize: type.body, lineHeight: 26, marginTop: -space.m },
  text: { fontFamily: font.regular, fontSize: type.label, lineHeight: 24 },
  device: { alignItems: 'center', gap: space.l },
  wideKey: { alignSelf: 'stretch' },
  form: { gap: space.m },
  keys: { flexDirection: 'row', gap: space.m, marginTop: space.m },
});
