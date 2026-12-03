import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Platform,
  LayoutAnimation,
  UIManager,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';
import { useTheme } from '../../contexts/ThemeContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import {
  AI_PROVIDERS,
  AIProvider,
  ProviderConfig,
  isLocalProvider,
  testAIConnection,
} from '../../services/aiService';
import ProviderBrandIcon from './icons/ProviderBrandIcon';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface AIProviderSelectorProps {
  onSaved?: () => void;
}

export const AIProviderSelector: React.FC<AIProviderSelectorProps> = ({ onSaved }) => {
  const { i18n } = useTranslation();
  const isTr = i18n.language === 'tr';
  const { isPro } = useSubscription();
  const {
    theme,
    isDark,
    palette,
    aiProvider,
    setAiProvider,
    providerConfigs,
    updateProviderConfig,
  } = useTheme();

  const [expandedId, setExpandedId] = useState<AIProvider | null>(aiProvider);
  const [showKeyMap, setShowKeyMap] = useState<Record<string, boolean>>({});
  const [drafts, setDrafts] = useState(providerConfigs);
  const [testingId, setTestingId] = useState<AIProvider | null>(null);
  const [testResult, setTestResult] = useState<{
    id: AIProvider;
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    setDrafts(providerConfigs);
  }, [providerConfigs]);

  const accent = palette.primary;
  const activeGradient: [string, string] = [palette.primary, palette.secondary || palette.primary];
  const glassBorderColor = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)';

  const handleCardPress = (id: AIProvider) => {
    if (!isPro && !isLocalProvider(id)) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      router.push('/paywall');
      return;
    }

    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (aiProvider !== id) {
      setAiProvider(id);
      setExpandedId(id);
    } else {
      setExpandedId((prev) => (prev === id ? null : id));
    }
  };

  const updateDraft = (id: AIProvider, patch: Partial<ProviderConfig>) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...patch },
    }));
  };

  const handleSaveProvider = (id: AIProvider) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    updateProviderConfig(id, drafts[id]);
    setAiProvider(id);
    onSaved?.();
  };

  const handleTestProvider = async (id: AIProvider) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setTestingId(id);
    setTestResult(null);
    try {
      await testAIConnection(id, drafts[id]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTestResult({
        id,
        ok: true,
        message: isTr ? 'Bağlantı başarılı!' : 'Connection verified!',
      });
    } catch (err: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const msg =
        err?.response?.data?.error?.message ||
        err?.message ||
        (isTr ? 'Bağlantı başarısız' : 'Connection failed');
      setTestResult({ id, ok: false, message: String(msg) });
    } finally {
      setTestingId(null);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.providerList}>
        {AI_PROVIDERS.map((item) => {
          const isLocked = !isPro && !isLocalProvider(item.id);
          const isActive = aiProvider === item.id && !isLocked;
          const isExpanded = expandedId === item.id && !isLocked;
          const draft = drafts[item.id] || {
            apiKey: '',
            model: item.defaultModel,
            endpoint: item.defaultEndpoint,
          };
          const configured = item.requiresKey
            ? Boolean(providerConfigs[item.id]?.apiKey?.trim())
            : true;
          const subtitle = draft.model?.trim() || item.defaultModel;
          const isKeyVisible = Boolean(showKeyMap[item.id]);

          const cardContent = (
            <View
              style={[
                styles.providerRowInner,
                {
                  backgroundColor: isDark
                    ? isActive
                      ? '#0F172A'
                      : 'rgba(255, 255, 255, 0.03)'
                    : isActive
                    ? '#FFFFFF'
                    : 'rgba(0, 0, 0, 0.02)',
                  borderColor: isActive
                    ? 'transparent'
                    : isDark
                    ? 'rgba(255, 255, 255, 0.08)'
                    : 'rgba(0, 0, 0, 0.06)',
                  borderWidth: isActive ? 0 : 1,
                },
              ]}
            >
              {/* Card Header Row */}
              <TouchableOpacity
                style={styles.providerRowTouchable}
                onPress={() => handleCardPress(item.id)}
                activeOpacity={0.75}
              >
                {isActive ? (
                  <LinearGradient
                    colors={activeGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.providerIconActive}
                  >
                    <ProviderBrandIcon provider={item.id} size={20} color="#FFFFFF" />
                  </LinearGradient>
                ) : (
                  <View style={styles.providerIconInactive}>
                    <ProviderBrandIcon
                      provider={item.id}
                      size={20}
                      color={isDark ? '#FFFFFF' : '#1F2937'}
                    />
                  </View>
                )}

                <View style={styles.providerTextCol}>
                  <Text style={[styles.providerName, { color: theme.colors.text.primary }]}>
                    {item.name}
                  </Text>
                  <Text
                    style={[styles.providerSubtitle, { color: theme.colors.text.tertiary }]}
                    numberOfLines={1}
                  >
                    {subtitle}
                  </Text>
                </View>

                {isLocked ? (
                  <View style={[styles.proPill, { backgroundColor: accent + '20', borderColor: accent + '45' }]}>
                    <Ionicons name="lock-closed" size={10} color={accent} />
                    <Text style={[styles.proPillText, { color: accent }]}>PRO</Text>
                  </View>
                ) : isActive ? (
                  <LinearGradient
                    colors={activeGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.activeBadge}
                  >
                    <Ionicons name="checkmark" size={13} color="#FFFFFF" />
                  </LinearGradient>
                ) : configured ? (
                  <View style={styles.connectedPill}>
                    <View style={styles.connectedDot} />
                    <Text style={styles.connectedText}>
                      {isTr ? 'Hazır' : 'Connected'}
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.notConnectedText, { color: theme.colors.text.tertiary }]}>
                    {isTr ? 'Bağlı değil' : 'Not connected'}
                  </Text>
                )}

                <Ionicons
                  name={isExpanded ? 'chevron-up' : 'chevron-down'}
                  size={15}
                  color={theme.colors.text.tertiary}
                  style={{ marginLeft: 8 }}
                />
              </TouchableOpacity>

              {/* Expandable Form */}
              {isExpanded && (
                <View
                  style={[
                    styles.expandedForm,
                    {
                      borderTopColor: isDark
                        ? 'rgba(255, 255, 255, 0.07)'
                        : 'rgba(0, 0, 0, 0.06)',
                    },
                  ]}
                >
                  {item.requiresKey && (
                    <View style={styles.formGroup}>
                      <View style={styles.formLabelRow}>
                        <Text style={[styles.formLabel, { color: theme.colors.text.secondary }]}>
                          {item.name} API Key
                        </Text>
                        {item.keyUrl && (
                          <TouchableOpacity
                            onPress={() => Linking.openURL(item.keyUrl!)}
                            hitSlop={{ top: 6, bottom: 6, left: 8, right: 8 }}
                          >
                            <Text style={[styles.getKeyText, { color: accent }]}>
                              {isTr ? 'Anahtar Al' : 'Get Key'}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                      <View
                        style={[
                          styles.inputWrapper,
                          {
                            backgroundColor: isDark
                              ? 'rgba(255, 255, 255, 0.05)'
                              : 'rgba(0, 0, 0, 0.03)',
                            borderColor: glassBorderColor,
                          },
                        ]}
                      >
                        <Ionicons
                          name="key-outline"
                          size={16}
                          color={theme.colors.text.tertiary}
                          style={{ marginRight: 10 }}
                        />
                        <TextInput
                          style={[styles.input, { color: theme.colors.text.primary }]}
                          placeholder={item.keyPlaceholder || 'API Key...'}
                          placeholderTextColor={theme.colors.text.tertiary}
                          value={draft.apiKey}
                          onChangeText={(val) => updateDraft(item.id, { apiKey: val })}
                          secureTextEntry={!isKeyVisible}
                          autoCapitalize="none"
                          autoCorrect={false}
                        />
                        <TouchableOpacity
                          onPress={() =>
                            setShowKeyMap((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                          }
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons
                            name={isKeyVisible ? 'eye-off-outline' : 'eye-outline'}
                            size={18}
                            color={theme.colors.text.tertiary}
                          />
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}

                  {(item.id === 'ollama' || item.id === 'ollama_cloud' || item.id === 'lmstudio') && (
                    <View style={styles.formGroup}>
                      <Text style={[styles.formLabel, { color: theme.colors.text.secondary }]}>
                        {item.name} {isTr ? 'Sunucu Adresi' : 'Endpoint URL'}
                      </Text>
                      <View
                        style={[
                          styles.inputWrapper,
                          {
                            backgroundColor: isDark
                              ? 'rgba(255, 255, 255, 0.05)'
                              : 'rgba(0, 0, 0, 0.03)',
                            borderColor: glassBorderColor,
                          },
                        ]}
                      >
                        <Ionicons
                          name="server-outline"
                          size={16}
                          color={theme.colors.text.tertiary}
                          style={{ marginRight: 10 }}
                        />
                        <TextInput
                          style={[styles.input, { color: theme.colors.text.primary }]}
                          placeholder={item.defaultEndpoint}
                          placeholderTextColor={theme.colors.text.tertiary}
                          value={draft.endpoint ?? item.defaultEndpoint ?? ''}
                          onChangeText={(val) => updateDraft(item.id, { endpoint: val })}
                          autoCapitalize="none"
                          autoCorrect={false}
                        />
                      </View>
                    </View>
                  )}

                  <View style={styles.formGroup}>
                    <Text style={[styles.formLabel, { color: theme.colors.text.secondary }]}>
                      {item.name} {isTr ? 'Model' : 'Model'}
                    </Text>
                    <View
                      style={[
                        styles.inputWrapper,
                        {
                          backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.05)'
                            : 'rgba(0, 0, 0, 0.03)',
                          borderColor: glassBorderColor,
                        },
                      ]}
                    >
                      <Ionicons
                        name="options-outline"
                        size={16}
                        color={theme.colors.text.tertiary}
                        style={{ marginRight: 10 }}
                      />
                      <TextInput
                        style={[styles.input, { color: theme.colors.text.primary }]}
                        placeholder={item.defaultModel}
                        placeholderTextColor={theme.colors.text.tertiary}
                        value={draft.model}
                        onChangeText={(val) => updateDraft(item.id, { model: val })}
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                    </View>
                  </View>

                  {testResult?.id === item.id && (
                    <View
                      style={[
                        styles.testFeedback,
                        {
                          backgroundColor: testResult.ok
                            ? 'rgba(74, 222, 128, 0.1)'
                            : 'rgba(239, 68, 68, 0.1)',
                          borderColor: testResult.ok
                            ? 'rgba(74, 222, 128, 0.3)'
                            : 'rgba(239, 68, 68, 0.3)',
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: testResult.ok ? '#4ADE80' : '#EF4444',
                          fontSize: 12,
                          fontFamily: 'Outfit_600SemiBold',
                        }}
                      >
                        {testResult.message}
                      </Text>
                    </View>
                  )}

                  <View style={styles.actionBtnRow}>
                    <TouchableOpacity
                      style={[
                        styles.testBtn,
                        {
                          borderColor: glassBorderColor,
                          backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.06)'
                            : 'rgba(0, 0, 0, 0.04)',
                        },
                      ]}
                      onPress={() => handleTestProvider(item.id)}
                      disabled={testingId === item.id}
                      activeOpacity={0.7}
                    >
                      {testingId === item.id ? (
                        <ActivityIndicator size="small" color={accent} />
                      ) : (
                        <>
                          <Ionicons
                            name="flash-outline"
                            size={15}
                            color={accent}
                            style={{ marginRight: 6 }}
                          />
                          <Text style={[styles.testBtnText, { color: accent }]}>
                            {isTr ? 'Test Et' : 'Test'}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.saveBtn}
                      onPress={() => handleSaveProvider(item.id)}
                      activeOpacity={0.8}
                    >
                      <LinearGradient
                        colors={activeGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.saveBtnGradient}
                      >
                        <Ionicons
                          name="save-outline"
                          size={15}
                          color="#FFFFFF"
                          style={{ marginRight: 6 }}
                        />
                        <Text style={styles.saveBtnText}>
                          {isTr ? 'Kaydet' : 'Save'}
                        </Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          );

          if (isActive) {
            return (
              <LinearGradient
                key={item.id}
                colors={activeGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.activeCardBorder}
              >
                {cardContent}
              </LinearGradient>
            );
          }

          return (
            <View key={item.id} style={styles.inactiveCardWrapper}>
              {cardContent}
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  providerList: {
    gap: 10,
  },
  activeCardBorder: {
    borderRadius: 18,
    padding: 1.5,
  },
  inactiveCardWrapper: {
    borderRadius: 16,
  },
  providerRowInner: {
    borderRadius: 16.5,
    overflow: 'hidden',
  },
  providerRowTouchable: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  providerIconActive: {
    width: 38,
    height: 38,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  providerIconInactive: {
    width: 38,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  providerTextCol: {
    flex: 1,
    marginRight: 8,
  },
  providerName: {
    fontSize: 15,
    fontFamily: 'Outfit_700Bold',
  },
  providerSubtitle: {
    fontSize: 12,
    fontFamily: 'Outfit_400Regular',
    marginTop: 2,
  },
  activeBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  connectedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(74, 222, 128, 0.12)',
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 4,
    gap: 5,
  },
  connectedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4ADE80',
  },
  connectedText: {
    color: '#4ADE80',
    fontSize: 11,
    fontFamily: 'Outfit_700Bold',
  },
  notConnectedText: {
    fontSize: 11,
    fontFamily: 'Outfit_500Medium',
  },
  proPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  proPillText: {
    fontSize: 10,
    fontFamily: 'Outfit_800ExtraBold',
    letterSpacing: 0.6,
  },
  expandedForm: {
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 16,
    gap: 12,
  },
  formGroup: {
    gap: 6,
  },
  formLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  formLabel: {
    fontSize: 12,
    fontFamily: 'Outfit_600SemiBold',
  },
  getKeyText: {
    fontSize: 12,
    fontFamily: 'Outfit_600SemiBold',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Outfit_500Medium',
  },
  testFeedback: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  actionBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  testBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  testBtnText: {
    fontSize: 13,
    fontFamily: 'Outfit_600SemiBold',
  },
  saveBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    overflow: 'hidden',
  },
  saveBtnGradient: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: 'Outfit_700Bold',
  },
});
