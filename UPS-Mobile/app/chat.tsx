import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, NativeScrollEvent, NativeSyntheticEvent, Pressable, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { KeyboardAvoidingView, useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { ChevronDown, ChevronLeft, Send, Trash2 } from 'lucide-react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { font, radius, space, type, useDesign } from '../constants/design';
import { useTheme } from '../contexts/ThemeContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { AI_PROVIDERS, ChatMessageParam, isLocalProvider, sendAIChatCompletion } from '../services/aiService';
import { UPSWorkInfo, useUPSData } from '../services/upsService';
import { Key } from '../components/device/Key';
import { Report } from '../components/device/Report';

const STORAGE_KEY = '@ups_chat_history';
const MAX_HISTORY = 6;
const TIMEOUT = 10_000;
// Local models (Ollama, LM Studio) often need well over 10 s on consumer hardware
const LOCAL_TIMEOUT = 90_000;

interface Message {
  id: string;
  text: string;
  role: 'ai' | 'user';
  timestamp: Date;
  status?: 'sent' | 'error';
}

const systemPrompt = (language: string, model: string, w?: UPSWorkInfo) =>
  language.startsWith('tr')
    ? `Sen ${model || 'UPS'} için teknik bir yardımcısın. Kesin, sade ve donanım odaklı yanıt ver.
Mevcut Donanım Durumu: Batarya %${w?.batteryCapacity ?? 0} (${w?.batteryVoltage ?? 0}V), Çalışma Süresi ${w?.batteryRemainTime ?? 0} dk, Şebeke ${w?.inputVoltage ?? 0}V @ ${w?.inputFrequency ?? 0}Hz, Çıkış ${w?.outputVoltage ?? 0}V @ ${w?.outputCurrent ?? 0}A, Yük %${w?.outputLoadPercent ?? 0}, Sıcaklık ${w?.temperatureView ?? 0}°C, Mod ${w?.workMode ?? 'bilinmiyor'}.
Sistem Konfigürasyonu: EcoMod ${w?.ecomode ?? 'N/A'}, AutoReboot ${w?.autoReboot ?? 'N/A'}, ConverterMod ${w?.converterMode ?? 'N/A'}.
Aktif Uyarılar: ${w?.warnings?.length ? w.warnings.join(', ') : 'Yok'}.
Kısa ol. Asla LaTeX ($...$, \\approx, \\times, \\frac vb.) kullanma; ≈, ×, °C, ± gibi düz Unicode karakterler kullan.`
    : `You are a technical assistant for ${model || 'the UPS'}. Answer precisely, plainly and with a focus on the hardware.
Current Hardware State: Battery ${w?.batteryCapacity ?? 0}% (${w?.batteryVoltage ?? 0}V), Runtime ${w?.batteryRemainTime ?? 0} mins, Grid ${w?.inputVoltage ?? 0}V @ ${w?.inputFrequency ?? 0}Hz, Output ${w?.outputVoltage ?? 0}V @ ${w?.outputCurrent ?? 0}A, Load ${w?.outputLoadPercent ?? 0}%, Temp ${w?.temperatureView ?? 0}°C, Mode ${w?.workMode ?? 'unknown'}.
System Config: EcoMode ${w?.ecomode ?? 'N/A'}, AutoReboot ${w?.autoReboot ?? 'N/A'}, ConverterMode ${w?.converterMode ?? 'N/A'}.
Active Warnings: ${w?.warnings?.length ? w.warnings.join(', ') : 'None'}.
Be concise. Never use LaTeX ($...$, \\approx, \\times, \\frac, etc.); use plain Unicode symbols like ≈, ×, °C, ± instead.`;

const Bubble = React.memo<{ message: Message }>(({ message }) => {
  const d = useDesign();
  const { i18n } = useTranslation();
  const mine = message.role === 'user';
  const bad = message.status === 'error';
  return (
    <View style={[styles.message, mine ? styles.mine : styles.theirs]}>
      <View style={mine || bad ? [styles.bubble, { backgroundColor: mine ? d.ink : d.well }] : null}>
        {mine || bad
          ? <Text selectable style={[styles.text, { color: mine ? d.paper : d.ink }]}>{message.text}</Text>
          : <Report text={message.text} />}
      </View>
      <Text style={[styles.time, mine && styles.right, { color: d.sub }]}>
        {message.timestamp.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}
      </Text>
    </View>
  );
});
Bubble.displayName = 'Bubble';

export default function ChatScreen() {
  const d = useDesign();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { serverIp, upsModel, aiProvider, providerConfigs } = useTheme();
  const { isPro } = useSubscription();
  const { data } = useUPSData(serverIp);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [away, setAway] = useState(false);
  const list = useRef<FlatList<Message>>(null);
  const { progress } = useReanimatedKeyboardAnimation();
  const closedPadding = insets.bottom + space.m;
  const bar = useAnimatedStyle(() => ({ paddingBottom: interpolate(progress.value, [0, 1], [closedPadding, space.s]) }));

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (!saved) return;
        const old = JSON.parse(saved) as (Omit<Message, 'timestamp'> & { timestamp: string })[];
        // Earlier versions stored the greeting as a message
        setMessages(old.filter((m) => m.id !== 'init-1').map((m) => ({ ...m, timestamp: new Date(m.timestamp) })));
      })
      .catch((e) => console.error('Failed to load the chat', e))
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(messages)).catch((e) => console.error('Failed to save the chat', e));
  }, [messages, loaded]);

  const add = (role: Message['role'], text: string, status: Message['status'] = 'sent') =>
    setMessages((prev) => [...prev, { id: `${role}-${Date.now()}-${prev.length}`, role, text, status, timestamp: new Date() }]);

  const send = async () => {
    const text = draft.trim();
    if (!text || waiting) return;
    if (!isPro && !isLocalProvider(aiProvider)) {
      router.push('/paywall');
      return;
    }
    setDraft('');
    setAway(false);
    add('user', text);

    const provider = AI_PROVIDERS.find((p) => p.id === aiProvider);
    const config = providerConfigs[aiProvider];
    if (provider?.requiresKey && !config?.apiKey?.trim()) {
      add('ai', t('chat.no_key', { provider: provider.name }), 'error');
      return;
    }

    setWaiting(true);
    try {
      const history: ChatMessageParam[] = messages
        .filter((m) => m.status !== 'error')
        .slice(-MAX_HISTORY)
        .map((m) => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.text }));
      add('ai', await sendAIChatCompletion(
        aiProvider,
        config,
        [{ role: 'system', content: systemPrompt(i18n.language, upsModel, data?.workInfo) }, ...history, { role: 'user', content: text }],
        { temperature: 0.7, maxTokens: 1024, timeout: isLocalProvider(aiProvider) ? LOCAL_TIMEOUT : TIMEOUT }
      ));
    } catch (e: any) {
      add('ai', t('chat.failed', { error: e?.response?.data?.error?.message ?? e?.message ?? '' }), 'error');
    } finally {
      setWaiting(false);
    }
  };

  const clear = () =>
    Alert.alert(t('chat.clear_title'), t('chat.clear_message'), [
      { text: t('chat.cancel'), style: 'cancel' },
      { text: t('chat.clear'), style: 'destructive', onPress: () => setMessages([]) },
    ]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/ai-audit'));

  const onScroll = useCallback(({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }: NativeSyntheticEvent<NativeScrollEvent>) => {
    setAway(contentSize.height - layoutMeasurement.height - contentOffset.y > 200);
  }, []);

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.flex, { backgroundColor: d.paper, paddingTop: insets.top }]}>
      <StatusBar barStyle={d.lightStatus ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />
      <View style={styles.head}>
        <Key label={t('chat.back')} height={52} onPress={back} style={styles.square}>{(color) => <ChevronLeft size={24} color={color} />}</Key>
        <Text accessibilityRole="header" style={[styles.title, { color: d.ink }]}>{t('chat.title')}</Text>
        <Key label={t('chat.clear')} height={52} disabled={!messages.length || waiting} onPress={clear} style={styles.square}>{(color) => <Trash2 size={20} color={color} />}</Key>
      </View>

      <View style={styles.flex}>
        <FlatList
          ref={list}
          data={messages}
          renderItem={({ item }) => <Bubble message={item} />}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={<Text style={[styles.text, styles.hello, { color: d.sub }]}>{t('chat.hello')}</Text>}
          ListFooterComponent={waiting ? (
            <View accessibilityLiveRegion="polite" style={styles.waiting}>
              <ActivityIndicator color={d.ink} />
              <Text style={[styles.time, { color: d.sub }]}>{t('chat.thinking')}</Text>
            </View>
          ) : null}
          onScroll={onScroll}
          scrollEventThrottle={32}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => !away && list.current?.scrollToEnd({ animated: false })}
        />
        {away && (
          <Key label={t('chat.latest')} height={52} onPress={() => list.current?.scrollToEnd({ animated: true })} style={[styles.square, styles.latest]}>
            {(color) => <ChevronDown size={22} color={color} />}
          </Key>
        )}
      </View>

      <Animated.View style={[styles.bar, { backgroundColor: d.paper }, bar]}>
        <TextInput
          accessibilityLabel={t('chat.placeholder')}
          placeholder={t('chat.placeholder')}
          placeholderTextColor={d.sub}
          value={draft}
          onChangeText={setDraft}
          multiline
          maxLength={2000}
          style={[styles.input, { color: d.ink, backgroundColor: d.well }]}
        />
        <Key accent label={t('chat.send')} height={54} busy={waiting} disabled={!draft.trim() && !waiting} onPress={send} style={styles.send}>{(color) => <Send size={20} color={color} />}</Key>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.m, paddingHorizontal: space.l, paddingVertical: space.s },
  title: { flex: 1, fontFamily: font.bold, fontSize: 24, lineHeight: 32 },
  square: { width: 52 },
  list: { paddingHorizontal: space.l, paddingVertical: space.m },
  hello: { marginBottom: space.l },
  message: { maxWidth: '88%', marginBottom: space.m, gap: 4 },
  mine: { alignSelf: 'flex-end' },
  theirs: { alignSelf: 'flex-start' },
  bubble: { borderRadius: radius, paddingHorizontal: 14, paddingVertical: 10 },
  text: { fontFamily: font.regular, fontSize: 17, lineHeight: 24 },
  time: { fontFamily: font.regular, fontSize: type.small, lineHeight: 20 },
  right: { textAlign: 'right' },
  waiting: { flexDirection: 'row', alignItems: 'center', gap: space.s, paddingBottom: space.m },
  latest: { position: 'absolute', right: space.l, bottom: space.m },
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s, paddingHorizontal: space.l, paddingTop: space.s },
  input: { flex: 1, minHeight: 54, maxHeight: 130, borderRadius: radius, paddingHorizontal: space.m, paddingVertical: 12, fontFamily: font.regular, fontSize: 17 },
  send: { width: 60 },
});
