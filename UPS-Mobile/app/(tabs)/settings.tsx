import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ScrollView, Dimensions, TextInput, Modal, Pressable, ActivityIndicator, Switch } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import * as Updates from 'expo-updates';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { testUPSConnection, useUPSData } from '../../services/upsService';
import { Settings as SettingsIcon, Sun, Moon, Monitor, ChevronDown, ChevronRight, Activity, ShieldCheck, Cpu, Key, Save, Languages, Check, X, Wifi, Copy, AlertTriangle, CheckCircle2, RotateCcw, Crown, Lock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import Animated, { FadeIn, FadeInUp, Layout, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useTheme, AccentColor, Palettes } from '../../contexts/ThemeContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlowCard } from '../../components/GlowCard';
import { AIProviderSelector } from '../../components/ai/AIProviderSelector';

const { width } = Dimensions.get('window');

const FREE_THEMES: AccentColor[] = ['purple', 'blue', 'slate'];

const getButtonTextColor = (hex: string) => {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.72 ? '#0F172A' : '#FFFFFF';
};

const PaletteItem = React.memo(({ colorName, values, isActive, isLocked, onPress, isDark }: any) => (
  <View style={styles.paletteWrapper}>
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={() => onPress(colorName)}
      style={[
        styles.paletteBox,
        {
          backgroundColor: isDark ? '#020617' : '#FFFFFF',
          borderColor: isActive
            ? values.primary
            : isDark
              ? 'rgba(255,255,255,0.08)'
              : 'rgba(0,0,0,0.08)',
          borderWidth: isActive ? 2 : 1,
        },
      ]}
    >
      <LinearGradient
        colors={values.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.paletteCircle}
      />
      {isLocked && (
        <View style={styles.paletteLockBadge}>
          <Lock size={10} color="#fff" />
        </View>
      )}
      <Text
        numberOfLines={1}
        style={[
          styles.paletteLabel,
          {
            color: isActive ? values.primary : (isDark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)'),
            fontFamily: isActive ? 'Outfit_800ExtraBold' : 'Outfit_600SemiBold',
          }
        ]}
      >
        {colorName.replace('_', ' ').toUpperCase()}
      </Text>
    </TouchableOpacity>
  </View>
));

const CollapsibleSection = React.memo(({ title, children, isOpen, onToggle, theme }: any) => {
  const rotate = useAnimatedStyle(() => ({
    transform: [{ rotate: withTiming(isOpen ? '180deg' : '0deg') }]
  }));

  return (
    <View style={styles.section}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onToggle}
        style={[
          styles.sectionHeader,
          {
            backgroundColor: isOpen ? theme.colors.accent.primary + '08' : theme.colors.surface,
            borderColor: isOpen ? theme.colors.accent.primary + '30' : theme.colors.border,
          }
        ]}
      >
        <View style={styles.sectionHeaderLeft}>
          <View style={[styles.statusDot, { backgroundColor: isOpen ? theme.colors.accent.primary : theme.colors.text.tertiary + '40' }]} />
          <Text style={[styles.sectionTitle, { color: theme.colors.text.primary, fontFamily: 'Outfit_700Bold' }]}>{title}</Text>
        </View>
        <Animated.View style={rotate}>
          <ChevronDown size={14} color={isOpen ? theme.colors.accent.primary : theme.colors.text.tertiary} />
        </Animated.View>
      </TouchableOpacity>

      {isOpen && (
        <Animated.View
          entering={FadeIn.duration(180)}
          style={styles.sectionContent}
        >
          {children}
        </Animated.View>
      )}
    </View>
  );
});

const NeuralToast = ({ visible, palette, isDark }: { visible: boolean; palette: any; isDark: boolean }) => {
  const { t } = useTranslation();
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: withTiming(visible ? 0 : 100, { duration: 500 }) }],
    opacity: withTiming(visible ? 1 : 0, { duration: 300 })
  }));

  if (!visible && animatedStyle.opacity === 0) return null;

  return (
    <Animated.View style={[styles.toastContainer, animatedStyle]}>
      <GlowCard palette={palette} isDark={isDark} borderRadius={20}>
        <View style={styles.toastContent}>
          <ShieldCheck size={18} color={palette.primary} />
          <View>
            <Text style={[styles.toastTitle, { color: palette.primary, fontFamily: 'Outfit_800ExtraBold' }]}>{t('settings.toast.title')}</Text>
            <Text style={[styles.toastSub, { color: isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.4)', fontFamily: 'Outfit_600SemiBold' }]}>{t('settings.toast.subtitle')}</Text>
          </View>
        </View>
      </GlowCard>
    </Animated.View>
  );
};

export default function SettingsScreen() {
  const { 
    theme, mode, setMode, isDark, accent, setAccent, 
    apiKey, setApiKey, modelId, setModelId, 
    serverIp, setServerIp, upsModel, setUpsModel, 
    upsTopology, setUpsTopology, glowRaysEnabled, setGlowRaysEnabled 
  } = useTheme();
  const { t, i18n } = useTranslation();
  const { isPro } = useSubscription();
  const { data: upsData } = useUPSData(serverIp);
  const detectedUpsModel = upsData?.workInfo?.deviceName?.trim() || upsModel;
  const insets = useSafeAreaInsets();
  const [showToast, setShowToast] = useState(false);
  const [showLangModal, setShowLangModal] = useState(false);

  const [sections, setSections] = useState({
    palette: false,
    appearance: true,
    neural: false,
    network: false,
    language: true,
    faq: false,
  });

  const [localKey, setLocalKey] = useState(apiKey);
  const [localModel, setLocalModel] = useState(modelId);
  const [localIp, setLocalIp] = useState(serverIp);
  const [localUpsModel, setLocalUpsModel] = useState(upsModel);
  const [localUpsTopology, setLocalUpsTopology] = useState(upsTopology);
  const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [testMsg, setTestMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [otaStatus, setOtaStatus] = useState<'idle' | 'checking' | 'uptodate' | 'error'>('idle');
  const [otaMessage, setOtaMessage] = useState('');

  const FIREWALL_CMD = 'netsh advfirewall firewall add rule name="UPS ViewPower" dir=in action=allow protocol=TCP localport=15178';

  const handleTest = async () => {
    if (!localIp.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTestStatus('testing');
    setTestMsg('');
    const res = await testUPSConnection(localIp.trim());
    if (res.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTestStatus('success');
      setTestMsg(res.portName ? res.portName : 'OK');
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setTestStatus('error');
      setTestMsg(res.message);
    }
  };

  const handleResetSetup = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await AsyncStorage.removeItem('HAS_COMPLETED_ONBOARDING');
    router.replace('/onboarding');
  };

  const handleCheckOtaUpdate = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (__DEV__ || !Updates.isEnabled) {
      setOtaStatus('error');
      setOtaMessage(
        i18n.language === 'tr'
          ? 'OTA yalnızca production/preview build içinde çalışır'
          : 'OTA updates only run in release/preview builds'
      );
      return;
    }
    setOtaStatus('checking');
    setOtaMessage('');
    try {
      const check = await Updates.checkForUpdateAsync();
      if (check.isAvailable) {
        await Updates.fetchUpdateAsync();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        await Updates.reloadAsync();
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setOtaStatus('uptodate');
        setOtaMessage(i18n.language === 'tr' ? 'Uygulama güncel' : 'App is up to date');
      }
    } catch (e: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setOtaStatus('error');
      setOtaMessage(e?.message || (i18n.language === 'tr' ? 'Güncelleme kontrolü başarısız' : 'Update check failed'));
    }
  };

  const handleCopyFirewall = async () => {
    await Clipboard.setStringAsync(FIREWALL_CMD);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  useEffect(() => {
    setLocalKey(apiKey);
  }, [apiKey]);

  useEffect(() => {
    setLocalModel(modelId);
  }, [modelId]);

  useEffect(() => {
    setLocalIp(serverIp);
  }, [serverIp]);

  useEffect(() => {
    setLocalUpsModel(upsModel);
  }, [upsModel]);

  useEffect(() => {
    setLocalUpsTopology(upsTopology);
  }, [upsTopology]);

  const toggleSection = useCallback((key: keyof typeof sections) => {
    setSections(prev => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleAccentChange = useCallback((color: AccentColor) => {
    if (!isPro && !FREE_THEMES.includes(color)) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      router.push('/paywall');
      return;
    }
    setAccent(color);
  }, [isPro, setAccent]);

  const saveConfig = () => {
    setApiKey(localKey);
    setModelId(localModel);
    setServerIp(localIp);
    setUpsModel(localUpsModel);
    setUpsTopology(localUpsTopology);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  const paletteGridContent = useMemo(() => (
    <View style={styles.paletteGrid}>
      {Object.entries(Palettes).map(([name, values]) => (
        <PaletteItem
          key={name}
          colorName={name as AccentColor}
          values={values}
          isActive={accent === name}
          isLocked={!isPro && !FREE_THEMES.includes(name as AccentColor)}
          onPress={handleAccentChange}
          isDark={isDark}
        />
      ))}
    </View>
  ), [accent, handleAccentChange, isDark, isPro]);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeIn} style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={[styles.headerIcon, { backgroundColor: theme.colors.accent.primary }]}>
              <SettingsIcon size={20} color="#fff" />
            </View>
            <View>
              <Text style={[styles.headerTitle, { color: theme.colors.text.primary, fontFamily: 'Outfit_800ExtraBold' }]}>{t('settings.header')}</Text>
              <Text style={[styles.headerSubtitle, { color: theme.colors.text.tertiary, fontFamily: 'Outfit_600SemiBold' }]}>{t('settings.subtitle')}</Text>
            </View>
          </View>
        </Animated.View>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.push('/paywall')}
          style={{ marginBottom: 16, borderRadius: 20, overflow: 'hidden' }}
        >
          <LinearGradient
            colors={Palettes[accent].gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 18,
              paddingVertical: 14,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Crown size={20} color="#fff" />
              <View>
                <Text style={{ color: '#fff', fontFamily: 'Outfit_900Black', fontSize: 13, letterSpacing: 0.8 }}>
                  {isPro
                    ? 'UPS CONTROL PRO AKTİF'
                    : i18n.language === 'tr' ? 'UPS CONTROL PRO’YA GEÇ' : 'UPGRADE TO PRO'}
                </Text>
                <Text style={{ color: 'rgba(255,255,255,0.8)', fontFamily: 'Outfit_500Medium', fontSize: 11 }}>
                  {isPro
                    ? i18n.language === 'tr' ? 'AI, Olay Geçmişi ve tüm temalar açık' : 'AI, Event Logs & all themes unlocked'
                    : i18n.language === 'tr' ? 'AI Asistan, Olay Geçmişi ve 30+ tema kilidini aç' : 'Unlock AI Assistant, Event Logs & 30+ themes'}
                </Text>
              </View>
            </View>
            {!isPro && (
              <ChevronRight size={18} color="#fff" />
            )}
          </LinearGradient>
        </TouchableOpacity>

        <CollapsibleSection title={t('settings.sections.language')} isOpen={sections.language} onToggle={() => toggleSection('language')} theme={theme}>
          <GlowCard palette={Palettes[accent]} isDark={isDark} borderRadius={24}>
            <View style={styles.langSelectorCard}>
              <View style={styles.langHeader}>
                <Languages size={18} color={theme.colors.accent.primary} />
                <Text style={[styles.langTitle, { color: theme.colors.text.primary, fontFamily: 'Outfit_700Bold' }]}>{t('settings.language.title')}</Text>
              </View>
              <Text style={[styles.langDesc, { color: theme.colors.text.tertiary, fontFamily: 'Outfit_500Medium' }]}>
                {t('settings.language.description')}
              </Text>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setShowLangModal(true)}
                style={[styles.langButton, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)', borderColor: theme.colors.accent.primary + '40' }]}
              >
                <View>
                  <Text style={[styles.langBtnLabel, { color: theme.colors.text.tertiary, fontFamily: 'Outfit_700Bold' }]}>{t('settings.language.current')}</Text>
                  <Text style={[styles.langBtnValue, { color: theme.colors.text.primary, fontFamily: 'Outfit_800ExtraBold' }]}>
                    {i18n.language === 'tr' ? 'TÜRKÇE (TR)' : 'ENGLISH (EN)'}
                  </Text>
                </View>
                <ChevronDown size={16} color={theme.colors.accent.primary} />
              </TouchableOpacity>
            </View>
          </GlowCard>
        </CollapsibleSection>

        <CollapsibleSection title={t('settings.sections.palette')} isOpen={sections.palette} onToggle={() => toggleSection('palette')} theme={theme}>
          {paletteGridContent}
        </CollapsibleSection>

        <CollapsibleSection title={t('settings.sections.appearance')} isOpen={sections.appearance} onToggle={() => toggleSection('appearance')} theme={theme}>
          <View style={styles.themeGrid}>
            <View style={{ flex: 1 }}>
              <GlowCard palette={Palettes[accent]} isDark={isDark} borderRadius={20} onPress={() => setMode('light')}>
                <View style={[styles.themeOption, { borderColor: mode === 'light' ? theme.colors.accent.primary : 'transparent', borderWidth: mode === 'light' ? 2 : 0 }]}>
                  <Sun size={20} color={mode === 'light' ? theme.colors.accent.primary : theme.colors.text.tertiary} />
                  <Text style={[styles.themeOptionLabel, { color: mode === 'light' ? theme.colors.text.primary : theme.colors.text.tertiary }]}>{t('settings.appearance.light')}</Text>
                </View>
              </GlowCard>
            </View>
            <View style={{ flex: 1 }}>
              <GlowCard palette={Palettes[accent]} isDark={isDark} borderRadius={20} onPress={() => setMode('dark')}>
                <View style={[styles.themeOption, { borderColor: mode === 'dark' ? theme.colors.accent.primary : 'transparent', borderWidth: mode === 'dark' ? 2 : 0 }]}>
                  <Moon size={20} color={mode === 'dark' ? theme.colors.accent.primary : theme.colors.text.tertiary} />
                  <Text style={[styles.themeOptionLabel, { color: mode === 'dark' ? theme.colors.text.primary : theme.colors.text.tertiary }]}>{t('settings.appearance.dark')}</Text>
                </View>
              </GlowCard>
            </View>
            <View style={{ flex: 1 }}>
              <GlowCard palette={Palettes[accent]} isDark={isDark} borderRadius={20} onPress={() => setMode('system')}>
                <View style={[styles.themeOption, { borderColor: mode === 'system' ? theme.colors.accent.primary : 'transparent', borderWidth: mode === 'system' ? 2 : 0 }]}>
                  <Monitor size={20} color={mode === 'system' ? theme.colors.accent.primary : theme.colors.text.tertiary} />
                  <Text style={[styles.themeOptionLabel, { color: mode === 'system' ? theme.colors.text.primary : theme.colors.text.tertiary }]}>{t('settings.appearance.system')}</Text>
                </View>
              </GlowCard>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, paddingHorizontal: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ color: theme.colors.text.primary, fontFamily: 'Outfit_600SemiBold', fontSize: 13 }}>
                {i18n.language === 'tr' ? 'Kart Çevre Işınları' : 'Card Border Glow Rays'}
              </Text>
              {!isPro && <Lock size={12} color={theme.colors.accent.primary} />}
            </View>
            <Switch
              value={glowRaysEnabled}
              onValueChange={(val) => {
                if (val && !isPro) {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  router.push('/paywall');
                  return;
                }
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setGlowRaysEnabled(val);
              }}
              trackColor={{ false: theme.colors.border, true: theme.colors.accent.primary + '80' }}
              thumbColor={glowRaysEnabled ? theme.colors.accent.primary : theme.colors.text.tertiary}
            />
          </View>
        </CollapsibleSection>

        <CollapsibleSection title={t('settings.sections.network')} isOpen={sections.network} onToggle={() => toggleSection('network')} theme={theme}>
          <GlowCard palette={Palettes[accent]} isDark={isDark} borderRadius={28}>
            <View style={styles.aiConfigCard}>
              <Text style={[styles.aiDescription, { color: theme.colors.text.tertiary, fontFamily: 'Outfit_500Medium' }]}>
                {t('settings.network.description')}
              </Text>
              <View style={{ gap: 16 }}>
                <View style={{ gap: 8 }}>
                  <Text style={[styles.inputLabel, { color: theme.colors.accent.primary, fontFamily: 'Outfit_800ExtraBold' }]}>{t('settings.network.label')}</Text>
                  <TextInput
                    value={localIp}
                    onChangeText={setLocalIp}
                    placeholder={t('settings.network.placeholder')}
                    placeholderTextColor="rgba(255,255,255,0.2)"
                    style={[styles.textInput, {
                      backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)',
                      borderColor: theme.colors.accent.primary + '30',
                      color: theme.colors.text.primary,
                      fontFamily: 'Outfit_600SemiBold'
                    }]}
                  />
                </View>

                <View style={styles.inputRow}>
                  <View style={{ flex: 1, gap: 8 }}>
                    <Text style={[styles.inputLabel, { color: theme.colors.text.tertiary, fontFamily: 'Outfit_800ExtraBold' }]}>{t('settings.network.ups_model')}</Text>
                    <TextInput
                      value={localUpsModel}
                      onChangeText={setLocalUpsModel}
                      placeholder={detectedUpsModel || 'ONLINE UPS'}
                      placeholderTextColor="rgba(255,255,255,0.2)"
                      style={[styles.textInput, {
                        backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)',
                        borderColor: theme.colors.border,
                        color: theme.colors.text.primary,
                        fontFamily: 'Outfit_600SemiBold'
                      }]}
                    />
                  </View>
                  <View style={{ flex: 1, gap: 8 }}>
                    <Text style={[styles.inputLabel, { color: theme.colors.text.tertiary, fontFamily: 'Outfit_800ExtraBold' }]}>{t('settings.network.ups_topology')}</Text>
                    <TextInput
                      value={localUpsTopology}
                      onChangeText={setLocalUpsTopology}
                      placeholder="ONLINE TOWER"
                      placeholderTextColor="rgba(255,255,255,0.2)"
                      style={[styles.textInput, {
                        backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)',
                        borderColor: theme.colors.border,
                        color: theme.colors.text.primary,
                        fontFamily: 'Outfit_600SemiBold'
                      }]}
                    />
                  </View>
                </View>
              </View>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={saveConfig}
                style={[styles.saveButton, { backgroundColor: theme.colors.accent.primary }]}
              >
                <Save size={16} color={getButtonTextColor(theme.colors.accent.primary)} />
                <Text style={[styles.saveButtonText, { color: getButtonTextColor(theme.colors.accent.primary), fontFamily: 'Outfit_900Black' }]}>{t('settings.network.button')}</Text>
              </TouchableOpacity>
            </View>
          </GlowCard>
        </CollapsibleSection>

        <CollapsibleSection title={t('settings.sections.neural')} isOpen={sections.neural} onToggle={() => toggleSection('neural')} theme={theme}>
          <View style={{ gap: 12 }}>
            <Text style={[styles.aiDescription, { color: theme.colors.text.tertiary, fontFamily: 'Outfit_500Medium', paddingHorizontal: 4 }]}>
              {t('settings.neural.description')}
            </Text>
            <AIProviderSelector
              onSaved={() => {
                setShowToast(true);
                setTimeout(() => setShowToast(false), 3000);
              }}
            />
          </View>
        </CollapsibleSection>

        <CollapsibleSection
          title={i18n.language === 'tr' ? 'SSS & KURULUM REHBERİ' : 'FAQ & SETUP GUIDE'}
          isOpen={sections.faq}
          onToggle={() => toggleSection('faq')}
          theme={theme}
        >
          <View style={{ gap: 10 }}>
            {(i18n.language === 'tr'
              ? [
                  {
                    q: 'Bu uygulama hangi UPS cihazlarıyla uyumludur?',
                    a: 'ViewPower uyumlu HTTP izleme protokolünü (varsayılan port 15178) kullanan masaüstü UPS servisleriyle uyumludur. Cihazınızın üreticisinden bağımsız olarak bu protokolü destekleyen modellerle (örn. FSP, Tunçmatik, Makelsan, Voltronic tabanlı UPS’ler) veri okuyabilir.',
                  },
                  {
                    q: 'Nasıl kurulur ve bağlantı sağlanır?',
                    a: '1) UPS’in USB veya seri kablosunu bilgisayarınıza bağlayın ve uyumlu izleme servisini (port 15178) çalıştırın.\n2) Telefonunuz ile bilgisayarınızı aynı yerel Wi-Fi ağına bağlayın.\n3) Bilgisayarda CMD açıp "ipconfig" yazarak yerel IPv4 adresini (örn. 192.168.1.50) alın ve Ağ Ayarları bölümüne girin.\n4) Bağlantı başarısız olursa PowerShell (Yönetici) üzerinden TCP 15178 portuna Windows Güvenlik Duvarı izni verin.',
                  },
                  {
                    q: 'Yerel AI (Ollama / LM Studio) nasıl bağlanır?',
                    a: 'Ollama Local ve LM Studio ücretsiz olarak yerel ağda çalışır. Telefonun bilgisayarınızdaki modele ulaşabilmesi için bilgisayarda ağ dinlemeyi açmanız gerekir (Ollama için OLLAMA_HOST=0.0.0.0, LM Studio için "Serve on Local Network"). Ardından sunucu adresine http://BILGISAYAR_IP:11434 (veya :1234) yazın.',
                  },
                  {
                    q: 'Ücretsiz ve Pro Plan Farkı / Abonelik & Satın Alma',
                    a: 'Ücretsiz sürümde canlı UPS izleme, donanım/tanılama ekranları, varsayılan temalar ve yerel AI (Ollama Local, LM Studio) dahildir. Pro planı; Olay Kayıtları Geçmişi, 30+ özel tema, Kart Çevre Işınları ve Bulut AI sağlayıcılarını (kendi API anahtarınızla Groq, Gemini, Claude, OpenAI, xAI, DeepSeek, OpenRouter, Ollama Cloud) açar.\n• Ödeme ve iptal işlemleri Google Play / App Store hesabınız üzerinden yönetilir.\n• Abonelikler dönem bitiminden en az 24 saat önce iptal edilmezse yenilenir; istediğiniz zaman mağaza ayarlarından iptal edebilirsiniz.\n• Cihaz değişikliğinde Pro ekranındaki "Satın Alımları Geri Yükle" ile erişiminizi geri alabilirsiniz.',
                  },
                  {
                    q: 'Veri Gizliliği ve Telif / Marka Bildirimi',
                    a: 'Tüm donanım verileri yalnızca yerel ağınız içinde okunur; AI analizlerinde ise yalnızca seçtiğiniz sağlayıcıya (yerel veya kendi API anahtarınızla bulut) gönderilir. Bu uygulama bağımsız bir üçüncü taraf istemcidir; ViewPower veya adı geçen herhangi bir UPS/yazılım üreticisiyle resmi bir bağı, ortaklığı veya onayı yoktur. Tüm ticari markalar ilgili sahiplerine aittir.',
                  },
                ]
              : [
                  {
                    q: 'Which UPS devices are supported?',
                    a: 'This app is compatible with desktop UPS monitoring services exposing the ViewPower-compatible HTTP protocol (default port 15178), including Voltronic / Megatec-Q1 based UPS units from various manufacturers.',
                  },
                  {
                    q: 'How do I set up the connection?',
                    a: '1) Connect your UPS to your PC via USB/serial and ensure the compatible monitoring service is running on port 15178.\n2) Connect your phone and PC to the same local Wi-Fi network.\n3) Run "ipconfig" in Windows CMD to find your PC local IPv4 address (e.g. 192.168.1.50) and enter it under Network Settings.\n4) If blocked, allow inbound TCP port 15178 in Windows Firewall (see the copyable command under Connection Test).',
                  },
                  {
                    q: 'How do Local AI (Ollama / LM Studio) providers work?',
                    a: 'Ollama Local and LM Studio are free to use on your LAN. Enable network binding on your PC (OLLAMA_HOST=0.0.0.0 for Ollama, or "Serve on Local Network" in LM Studio) and enter http://PC_IP:11434 (or :1234) as the endpoint URL.',
                  },
                  {
                    q: 'Free vs Pro / Subscriptions & Purchases',
                    a: 'The free tier includes live UPS telemetry, hardware & diagnostics panels, default themes, and Local AI (Ollama Local, LM Studio). Pro unlocks Event Logs History, 30+ custom themes, Card Glow Rays, and Cloud AI providers (BYOK: Groq, Gemini, Claude, OpenAI, xAI, DeepSeek, OpenRouter, Ollama Cloud using your own API key).\n• Billing and cancellations are handled securely by Google Play / App Store.\n• Subscriptions auto-renew unless cancelled at least 24 hours before the end of the current period.\n• Use "Restore Purchases" on the Pro screen if you reinstall or switch devices.',
                  },
                  {
                    q: 'Privacy & Trademark Disclaimer',
                    a: 'Hardware telemetry stays on your local network and is only sent to the AI provider you explicitly configure. This application is an independent third-party companion client and is not affiliated with, endorsed by, or sponsored by ViewPower or any UPS manufacturer. All trademarks belong to their respective owners.',
                  },
                ]
            ).map((item, idx) => (
              <View
                key={idx}
                style={{
                  backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)',
                  borderColor: theme.colors.border,
                  borderWidth: 1,
                  borderRadius: 18,
                  padding: 16,
                  gap: 6,
                }}
              >
                <Text style={{ color: theme.colors.accent.primary, fontFamily: 'Outfit_800ExtraBold', fontSize: 13 }}>
                  {item.q}
                </Text>
                <Text style={{ color: theme.colors.text.secondary, fontFamily: 'Outfit_500Medium', fontSize: 12, lineHeight: 18 }}>
                  {item.a}
                </Text>
              </View>
            ))}
          </View>
        </CollapsibleSection>

        {/* System Info Panel */}
        <Animated.View entering={FadeInUp.delay(400)} style={styles.section}>
          <GlowCard palette={Palettes[accent]} isDark={isDark} borderRadius={24}>
            <View style={[styles.systemPanel, { backgroundColor: isDark ? 'rgba(15, 23, 42, 0.4)' : 'rgba(226, 232, 240, 0.4)' }]}>
              <View style={styles.systemRow}>
                <ShieldCheck size={16} color={theme.colors.accent.success} />
                <Text style={[styles.systemLabel, { color: theme.colors.text.tertiary }]}>{t('settings.system.core_engine')}:</Text>
                <Text style={[styles.systemValue, { color: theme.colors.accent.success, fontFamily: 'Outfit_700Bold' }]}>{t('settings.system.stable')}</Text>
              </View>
              <View style={styles.systemRow}>
                <Cpu size={16} color={theme.colors.accent.primary} />
                <Text style={[styles.systemLabel, { color: theme.colors.text.tertiary }]}>{t('settings.system.active_atmosphere')}:</Text>
                <Text style={[styles.systemValue, { color: theme.colors.accent.primary, fontFamily: 'Outfit_700Bold' }]}>{accent.toUpperCase()}</Text>
              </View>
              <View style={[styles.systemRow, { justifyContent: 'space-between', paddingTop: 6, borderTopWidth: 1, borderTopColor: theme.colors.border }]}>
                <TouchableOpacity
                  onPress={() => Linking.openURL('https://metaframe-labs.github.io/PrivacyPolicy/')}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <Text style={{ color: theme.colors.accent.primary, fontFamily: 'Outfit_700Bold', fontSize: 12, textDecorationLine: 'underline' }}>
                    Privacy Policy
                  </Text>
                </TouchableOpacity>
                <Text style={{ color: theme.colors.text.tertiary, fontFamily: 'Outfit_600SemiBold', fontSize: 11 }}>
                  Built by MetaFrame Labs
                </Text>
              </View>
            </View>
          </GlowCard>
        </Animated.View>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleCheckOtaUpdate}
          disabled={otaStatus === 'checking'}
          style={[
            styles.otaButton,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.accent.primary + '40',
            },
          ]}
        >
          {otaStatus === 'checking' ? (
            <ActivityIndicator size="small" color={theme.colors.accent.primary} />
          ) : (
            <Wifi size={16} color={theme.colors.accent.primary} />
          )}
          <Text style={[styles.otaButtonText, { color: theme.colors.accent.primary, fontFamily: 'Outfit_800ExtraBold' }]}>
            {otaStatus === 'checking'
              ? i18n.language === 'tr' ? 'GÜNCELLEME KONTROL EDİLİYOR...' : 'CHECKING FOR UPDATES...'
              : i18n.language === 'tr' ? 'OTA GÜNCELLEMELERİ KONTROL ET' : 'CHECK FOR OTA UPDATES'}
          </Text>
        </TouchableOpacity>
        {otaMessage ? (
          <Text
            style={{
              textAlign: 'center',
              fontSize: 11,
              fontFamily: 'Outfit_600SemiBold',
              color: otaStatus === 'uptodate' ? '#10b981' : theme.colors.text.tertiary,
              marginBottom: 14,
              marginTop: -8,
            }}
          >
            {otaMessage}
          </Text>
        ) : null}

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleResetSetup}
          style={[
            styles.resetButton,
            {
              backgroundColor: isDark ? 'rgba(239, 68, 68, 0.08)' : 'rgba(239, 68, 68, 0.06)',
              borderColor: 'rgba(239, 68, 68, 0.3)',
            },
          ]}
        >
          <RotateCcw size={16} color="#EF4444" />
          <Text style={[styles.resetButtonText, { fontFamily: 'Outfit_800ExtraBold' }]}>
            {i18n.language === 'tr' ? 'KURULUMU SIFIRLA' : 'RESET SETUP'}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Persistent Alert Layer */}
      <NeuralToast visible={showToast} palette={Palettes[accent]} isDark={isDark} />

      {/* Language Selection Modal */}
      <Modal
        visible={showLangModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLangModal(false)}
      >
        <Pressable 
          style={styles.modalOverlay} 
          onPress={() => setShowLangModal(false)}
        >
          <Animated.View 
            entering={FadeInUp}
            style={[styles.modalContent, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.colors.text.primary, fontFamily: 'Outfit_800ExtraBold' }]}>
                {t('settings.language.selector')}
              </Text>
              <TouchableOpacity onPress={() => setShowLangModal(false)}>
                <X size={20} color={theme.colors.text.tertiary} />
              </TouchableOpacity>
            </View>

            <View style={styles.langOptions}>
              {[
                { id: 'en', label: 'ENGLISH', sub: 'UNITED STATES' },
                { id: 'tr', label: 'TÜRKÇE', sub: 'TÜRKİYE' }
              ].map((lang) => (
                <TouchableOpacity
                  key={lang.id}
                  activeOpacity={0.7}
                  onPress={() => {
                    i18n.changeLanguage(lang.id);
                    setShowLangModal(false);
                  }}
                  style={[
                    styles.langOption,
                    { 
                      backgroundColor: i18n.language === lang.id ? theme.colors.accent.primary + '15' : 'transparent',
                      borderColor: i18n.language === lang.id ? theme.colors.accent.primary : theme.colors.border
                    }
                  ]}
                >
                  <View>
                    <Text style={[styles.langOptionLabel, { color: i18n.language === lang.id ? theme.colors.accent.primary : theme.colors.text.primary, fontFamily: 'Outfit_700Bold' }]}>
                      {lang.label}
                    </Text>
                    <Text style={[styles.langOptionSub, { color: theme.colors.text.tertiary, fontFamily: 'Outfit_500Medium' }]}>
                      {lang.sub}
                    </Text>
                  </View>
                  {i18n.language === lang.id && (
                    <View style={[styles.checkCircle, { backgroundColor: theme.colors.accent.primary }]}>
                      <Check size={12} color={getButtonTextColor(theme.colors.accent.primary)} />
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </Animated.View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 20 },
  header: { marginBottom: 32 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 22, letterSpacing: -0.5 },
  headerSubtitle: { fontSize: 10, letterSpacing: 1.5, marginTop: 2 },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 15,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 16,
  },
  resetButtonText: {
    color: '#EF4444',
    fontSize: 12,
    letterSpacing: 1.2,
  },
  otaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 15,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 12,
  },
  otaButtonText: {
    fontSize: 12,
    letterSpacing: 1.1,
  },
  section: { marginBottom: 16 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
  },
  sectionHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  statusDot: { width: 4, height: 4, borderRadius: 2 },
  sectionTitle: { fontSize: 10, letterSpacing: 2 },
  sectionContent: { paddingTop: 20, paddingHorizontal: 4 },
  paletteGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    gap: 8,
  },
  paletteWrapper: {
    width: (width - 72) / 3,
    marginBottom: 8
  },
  paletteBox: {
    padding: 10,
    borderRadius: 16,
    alignItems: 'center',
    gap: 6,
    height: 72,
    justifyContent: 'center'
  },
  paletteCircle: { width: 24, height: 24, borderRadius: 12 },
  paletteLockBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  paletteLabel: { fontSize: 9, letterSpacing: 0.5 },
  themeGrid: { flexDirection: 'row', gap: 12 },
  themeOption: { flex: 1, height: 80, borderRadius: 20, padding: 12, alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 1 },
  themeOptionLabel: { fontSize: 10, fontFamily: 'Outfit_700Bold', letterSpacing: 1 },
  aiConfigCard: { padding: 24, gap: 20 },
  aiDescription: { fontSize: 9, lineHeight: 14, letterSpacing: 0.5 },
  inputRow: { flexDirection: 'row', gap: 16 },
  inputLabel: { fontSize: 8, letterSpacing: 1.5 },
  textInput: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 11
  },
  saveButton: {
    height: 52,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12
  },
  saveButtonText: { fontSize: 11, letterSpacing: 2 },
  systemPanel: { padding: 20, borderRadius: 24, borderWidth: 1.5, gap: 12 },
  systemRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  systemLabel: { fontSize: 9, fontFamily: 'Outfit_700Bold', letterSpacing: 1, flex: 1 },
  systemValue: { fontSize: 10, letterSpacing: 0.5 },
  toastContainer: {
    position: 'absolute',
    bottom: 40,
    left: 20,
    right: 20,
    zIndex: 1000
  },
  toastContent: {
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16
  },
  toastTitle: { fontSize: 11, letterSpacing: 1.5 },
  toastSub: { fontSize: 8, letterSpacing: 0.5, marginTop: 2 },
  langSelectorCard: { padding: 20, gap: 12 },
  langHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  langTitle: { fontSize: 11, letterSpacing: 1 },
  langDesc: { fontSize: 9, lineHeight: 14, letterSpacing: 0.5, opacity: 0.7 },
  langButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 8
  },
  langBtnLabel: { fontSize: 8, letterSpacing: 1, marginBottom: 2 },
  langBtnValue: { fontSize: 12, letterSpacing: 0.5 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24
  },
  modalContent: {
    width: '100%',
    borderRadius: 32,
    borderWidth: 1.5,
    padding: 24,
    gap: 24
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  modalTitle: { fontSize: 12, letterSpacing: 2 },
  langOptions: { gap: 12 },
  langOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderRadius: 20,
    borderWidth: 1.5
  },
  langOptionLabel: { fontSize: 13, letterSpacing: 1 },
  langOptionSub: { fontSize: 9, letterSpacing: 0.5, marginTop: 2 },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center'
  }
});
