import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { font, radius, space, type, useDesign } from '../../constants/design';
import { canStartTest, isOnBattery, isTestRunning, loginToUPS, sendUPSCommand, UPSCommand } from '../../services/upsService';
import { Cap, Key } from './Key';

const HOLD_MS = 1200;
const NOTE_MS = 6000;
const HINT_MS = 2500;

/** What is printed on a control key. The answer of the UPS replaces the name for a few seconds. */
const Words: React.FC<{ title: string; message?: string; color: string; busy: boolean }> = ({ title, message, color, busy }) => {
  if (busy) return <ActivityIndicator color={color} />;
  return (
    <Text
      accessibilityLiveRegion="polite"
      numberOfLines={message ? 3 : 1}
      adjustsFontSizeToFit
      maxFontSizeMultiplier={1.2}
      style={[message ? styles.note : styles.title, { color }]}
    >
      {message ?? title}
    </Text>
  );
};

/** Turns the alarm sound on and off. While the alarm sounds in an outage it is the only coloured key. */
const AlarmSwitch: React.FC<{ note?: string; on: boolean; urgent: boolean; busy: boolean; disabled: boolean; onPress: () => void }> = ({ note, on, urgent, busy, disabled, onPress }) => {
  const d = useDesign();
  const { t } = useTranslation();
  const paint = urgent ? d.main : d.control;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={t('control.alarm_title')}
      accessibilityState={{ checked: on, busy, disabled }}
      disabled={disabled || busy}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
      style={styles.flex}
    >
      {({ pressed }) => (
        <Cap paint={paint} pressed={pressed} dim={disabled} style={styles.key}>
          <Words title={t(urgent ? 'control.mute' : on ? 'control.alarm_turn_off' : 'control.alarm_turn_on')} message={note} color={paint.print} busy={busy} />
        </Cap>
      )}
    </Pressable>
  );
};

/** The test moves the load to the battery, so it has to be held down until it is filled. A short press says so. */
const TestKey: React.FC<{ note?: string; running: boolean; busy: boolean; linked: boolean; possible: boolean; onStart: () => void; onStop: () => void }> = ({ note, running, busy, linked, possible, onStart, onStop }) => {
  const d = useDesign();
  const { t } = useTranslation();
  const [hint, setHint] = useState('');
  const fill = useSharedValue(0);
  const bar = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  const off = !linked || busy;
  // The test starts while the finger is still down. Its release must not count as a press on "stop"
  const pressedAs = useRef<'start' | 'stop' | null>(null);

  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(''), HINT_MS);
    return () => clearTimeout(timer);
  }, [hint]);

  const start = () => {
    if (possible) onStart();
    else setHint(t('control.test_wait'));
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={running ? t('control.test_stop') : t('control.test')}
      accessibilityHint={running ? undefined : t(possible ? 'control.test_hold' : 'control.test_wait')}
      accessibilityState={{ disabled: off || !(running || possible), busy }}
      disabled={off}
      delayLongPress={HOLD_MS}
      onPress={() => {
        // Screen readers press without onPressIn
        if (pressedAs.current === null) (running ? onStop : start)();
        else if (pressedAs.current === 'stop') onStop();
        else setHint(t(possible ? 'control.test_hold' : 'control.test_wait'));
        pressedAs.current = null;
      }}
      onPressIn={() => {
        pressedAs.current = running ? 'stop' : 'start';
        setHint('');
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        if (!running && possible) fill.value = withTiming(1, { duration: HOLD_MS, easing: Easing.linear });
      }}
      onPressOut={() => { fill.value = withTiming(0, { duration: 160 }); }}
      onLongPress={() => {
        if (pressedAs.current === 'stop' || (pressedAs.current === null && running)) onStop();
        else {
          if (possible) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          start();
        }
      }}
      style={styles.flex}
    >
      {({ pressed }) => (
        <Cap paint={d.control} pressed={pressed} dim={!linked || (!running && !possible && !hint)} style={styles.key}>
          <Words title={t(running ? 'control.test_stop' : 'control.test')} message={note ?? (hint || undefined)} color={d.control.print} busy={busy} />
          <View pointerEvents="none" style={styles.gauge}><Animated.View style={[styles.fill, bar]} /></View>
        </Cap>
      )}
    </Pressable>
  );
};

interface Props {
  ip: string;
  workMode?: string;
  buzzerOn: boolean;
  /** False while the readings are missing or stale: no command is sent blindly. */
  linked: boolean;
}

/** The physical controls: alarm sound and battery test. Asks for the ViewPower password when it is needed. */
export const ControlDeck: React.FC<Props> = ({ ip, workMode, buzzerOn, linked }) => {
  const d = useDesign();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [sending, setSending] = useState<UPSCommand | null>(null);
  const [message, setMessage] = useState<{ from: UPSCommand; text: string } | null>(null);
  const [pending, setPending] = useState<UPSCommand | null>(null);
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const running = isTestRunning(workMode);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), NOTE_MS);
    return () => clearTimeout(timer);
  }, [message]);

  const noteFor = (...commands: UPSCommand[]) => (message && commands.includes(message.from) ? message.text : undefined);

  const send = async (command: UPSCommand) => {
    setSending(command);
    setMessage(null);
    try {
      const result = await sendUPSCommand(ip, command);
      if (result === 'nologin') {
        setPassword('');
        setLoginError('');
        setPending(command);
      } else if (result === 'failed') {
        setMessage({ from: command, text: t('control.failed') });
      } else {
        const done = { buzzerON: 'alarm_on', buzzerOFF: 'alarm_off', secondsTestStart: 'test_started', secondsTestCancel: 'test_stopped' }[command];
        setMessage({ from: command, text: t(`control.${done}`) });
        await queryClient.invalidateQueries({ queryKey: ['upsData', ip] });
      }
    } catch {
      setMessage({ from: command, text: t('control.unreachable') });
    } finally {
      setSending(null);
    }
  };

  const login = async () => {
    if (!pending || !password) return;
    setLoggingIn(true);
    setLoginError('');
    try {
      const result = await loginToUPS(ip, password);
      if (result === 'success') {
        const command = pending;
        setPending(null);
        setPassword('');
        await send(command);
      } else {
        setLoginError(t(`control.login_${result}`));
      }
    } catch {
      setLoginError(t('control.unreachable'));
    } finally {
      setLoggingIn(false);
    }
  };

  return (
    <View>
      <View style={styles.deck}>
        <AlarmSwitch
          urgent={linked && buzzerOn && isOnBattery(workMode) && !running}
          note={noteFor('buzzerON', 'buzzerOFF')}
          on={buzzerOn}
          busy={sending === 'buzzerON' || sending === 'buzzerOFF'}
          disabled={!linked}
          onPress={() => send(buzzerOn ? 'buzzerOFF' : 'buzzerON')}
        />
        <TestKey
          note={noteFor('secondsTestStart', 'secondsTestCancel')}
          running={running}
          busy={sending === 'secondsTestStart' || sending === 'secondsTestCancel'}
          linked={linked}
          possible={canStartTest(workMode)}
          onStart={() => send('secondsTestStart')}
          onStop={() => send('secondsTestCancel')}
        />
      </View>

      <Modal visible={pending !== null} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setPending(null)}>
        <KeyboardAvoidingView behavior="padding" style={styles.modal}>
          <Pressable accessibilityLabel={t('control.cancel')} style={styles.backdrop} onPress={() => setPending(null)} />
          <View style={[styles.sheet, { backgroundColor: d.paper, paddingBottom: insets.bottom + space.l }]}>
            <Text accessibilityRole="header" style={[styles.sheetTitle, { color: d.ink }]}>{t('control.login_title')}</Text>
            <Text style={[styles.sheetText, { color: d.sub }]}>{t('control.login_text')}</Text>
            <TextInput
              autoFocus
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={login}
              accessibilityLabel={t('control.login_password')}
              placeholder={t('control.login_password')}
              placeholderTextColor={d.sub}
              style={[styles.input, { color: d.ink, backgroundColor: d.well }]}
            />
            {!!loginError && <Text accessibilityLiveRegion="polite" style={[styles.sheetText, { color: d.ink }]}>{loginError}</Text>}
            <View style={styles.row}>
              <Key label={t('control.cancel')} onPress={() => setPending(null)} style={styles.flex} />
              <Key accent label={t('control.login_button')} busy={loggingIn} disabled={!password} onPress={login} style={styles.wide} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  deck: { flexDirection: 'row', gap: space.m },
  key: { height: 72 },
  title: { fontFamily: font.bold, fontSize: type.body },
  note: { fontFamily: font.bold, fontSize: 16, lineHeight: 20, textAlign: 'center' },
  gauge: { position: 'absolute', left: 14, right: 14, bottom: -14, height: 5 },
  fill: { height: 5, borderRadius: 2.5, backgroundColor: '#D64000' },
  row: { flexDirection: 'row', gap: space.m },
  flex: { flex: 1 },
  wide: { flex: 2 },
  modal: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(8,9,12,0.6)' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: space.l, gap: space.m },
  sheetTitle: { fontFamily: font.bold, fontSize: 24, lineHeight: 32 },
  sheetText: { fontFamily: font.regular, fontSize: type.label, lineHeight: 24 },
  input: { minHeight: 54, borderRadius: radius, paddingHorizontal: space.m, fontFamily: font.regular, fontSize: type.body },
});
