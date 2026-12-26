import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { Lock, Minus, Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { font, space, type, useDesign } from '../../constants/design';
import { useTheme } from '../../contexts/ThemeContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { AI_PROVIDERS, AIProvider, isLocalProvider, ProviderConfig, testAIConnection } from '../../services/aiService';
import { Field } from '../device/Field';
import { Key } from '../device/Key';
import ProviderBrandIcon from './icons/ProviderBrandIcon';

interface Message {
  id: AIProvider;
  text: string;
  bad: boolean;
}

/** The list of AI providers. Pressing one puts it in use and opens its settings. */
export const AIProviderSelector: React.FC = () => {
  const d = useDesign();
  const { t } = useTranslation();
  const { isPro } = useSubscription();
  const { aiProvider, setAiProvider, providerConfigs, updateProviderConfig } = useTheme();
  const [open, setOpen] = useState<AIProvider | null>(null);
  const [keyVisible, setKeyVisible] = useState(false);
  const [drafts, setDrafts] = useState(providerConfigs);
  const [testing, setTesting] = useState<AIProvider | null>(null);
  const [message, setMessage] = useState<Message | null>(null);

  useEffect(() => setDrafts(providerConfigs), [providerConfigs]);

  const choose = (id: AIProvider) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (!isPro && !isLocalProvider(id)) {
      router.push('/paywall');
      return;
    }
    setKeyVisible(false);
    setOpen(open === id ? null : id);
    if (aiProvider !== id) setAiProvider(id);
  };

  const change = (id: AIProvider, patch: Partial<ProviderConfig>) => {
    setMessage(null);
    setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  };

  const save = (id: AIProvider) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    updateProviderConfig(id, drafts[id]);
    setAiProvider(id);
    setMessage({ id, text: t('providers.saved'), bad: false });
  };

  const test = async (id: AIProvider) => {
    setTesting(id);
    setMessage(null);
    try {
      await testAIConnection(id, drafts[id]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setMessage({ id, text: t('providers.test_ok'), bad: false });
    } catch (e: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setMessage({ id, text: t('providers.test_failed', { error: e?.response?.data?.error?.message ?? e?.message ?? '' }), bad: true });
    } finally {
      setTesting(null);
    }
  };

  return (
    <View>
      {AI_PROVIDERS.map((item) => {
        const locked = !isPro && !isLocalProvider(item.id);
        const active = aiProvider === item.id && !locked;
        const expanded = open === item.id && !locked;
        const draft = drafts[item.id] ?? { apiKey: '', model: '', endpoint: item.defaultEndpoint };
        const configured = !item.requiresKey || !!providerConfigs[item.id]?.apiKey?.trim();
        const state = locked ? 'Pro' : active ? t('providers.in_use') : configured ? t('providers.ready') : t('providers.no_key');
        const Sign = expanded ? Minus : Plus;
        return (
          <View key={item.id} style={[styles.item, { borderColor: d.idle }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${item.name}, ${state}`}
              accessibilityState={{ selected: active, expanded }}
              onPress={() => choose(item.id)}
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
            >
              <ProviderBrandIcon provider={item.id} size={22} color={d.ink} />
              <View style={styles.flex}>
                <Text style={[styles.name, { color: d.ink }]}>{item.name}</Text>
                {!!draft.model?.trim() && <Text numberOfLines={1} style={[styles.text, { color: d.sub }]}>{draft.model.trim()}</Text>}
              </View>
              <Text style={[active ? styles.name : styles.text, { color: active ? d.ink : d.sub }]}>{state}</Text>
              {locked ? <Lock size={18} color={d.sub} /> : <Sign size={20} color={d.ink} />}
            </Pressable>

            {expanded && (
              <View style={styles.form}>
                {item.requiresKey && (
                  <>
                    <Field
                      label={t('providers.api_key')}
                      placeholder={item.keyPlaceholder}
                      value={draft.apiKey}
                      onChangeText={(apiKey) => change(item.id, { apiKey })}
                      secureTextEntry={!keyVisible}
                      action={
                        <Pressable accessibilityRole="button" onPress={() => setKeyVisible(!keyVisible)} style={styles.inline}>
                          <Text style={[styles.link, { color: d.ink }]}>{t(keyVisible ? 'providers.hide' : 'providers.show')}</Text>
                        </Pressable>
                      }
                    />
                    {item.keyUrl && (
                      <Pressable accessibilityRole="link" onPress={() => Linking.openURL(item.keyUrl!)} style={styles.getKey}>
                        <Text style={[styles.link, { color: d.ink }]}>{t('providers.get_key')}</Text>
                      </Pressable>
                    )}
                  </>
                )}
                {item.defaultEndpoint && (
                  <Field
                    label={t('providers.server')}
                    placeholder={item.defaultEndpoint}
                    value={draft.endpoint ?? item.defaultEndpoint}
                    onChangeText={(endpoint) => change(item.id, { endpoint })}
                    keyboardType="url"
                  />
                )}
                <Field label={t('providers.model')} hint={t(isLocalProvider(item.id) ? 'providers.model_hint_local' : 'providers.model_hint')} value={draft.model} onChangeText={(model) => change(item.id, { model })} />
                {message?.id === item.id && (
                  <Text accessibilityLiveRegion="polite" style={[styles.text, { color: d.ink }]}>{message.text}</Text>
                )}
                <View style={styles.keys}>
                  <Key label={t('providers.test')} busy={testing === item.id} onPress={() => test(item.id)} style={styles.flex} />
                  <Key accent label={t('providers.save')} onPress={() => save(item.id)} style={styles.flex} />
                </View>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  item: { borderTopWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 62, paddingVertical: space.s },
  name: { fontFamily: font.bold, fontSize: type.label, lineHeight: 24 },
  text: { fontFamily: font.regular, fontSize: type.label, lineHeight: 24 },
  form: { gap: space.m, paddingBottom: space.l },
  inline: { minHeight: 48, justifyContent: 'center', paddingHorizontal: space.s },
  getKey: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  link: { fontFamily: font.bold, fontSize: type.label, textDecorationLine: 'underline' },
  keys: { flexDirection: 'row', gap: space.m },
});
