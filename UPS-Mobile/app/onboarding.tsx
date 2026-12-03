import React, { useState, useRef, useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  Dimensions, 
  TextInput, 
  ScrollView,
  ActivityIndicator,
  Image
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { AIProviderSelector } from '../components/ai/AIProviderSelector';
import { useTheme } from '../contexts/ThemeContext';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { 
  FadeIn, 
  FadeInDown, 
  FadeOut, 
  ZoomIn,
  SlideInRight, 
  SlideOutLeft,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  cancelAnimation,
  Easing
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { 
  Battery, 
  Zap, 
  Brain, 
  ChevronRight, 
  ShieldCheck, 
  Server, 
  Key, 
  Terminal,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  RefreshCw,
  HelpCircle,
  Wifi
} from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';
import { testUPSConnection } from '../services/upsService';

const { width, height } = Dimensions.get('window');

const FIREWALL_CMD = 'netsh advfirewall firewall add rule name="UPS ViewPower" dir=in action=allow protocol=TCP localport=15178';

const Onboarding = () => {
  const { theme, palette, isDark, setServerIp, serverIp } = useTheme();
  const { t, i18n } = useTranslation();
  const isTr = i18n.language === 'tr';
  const [step, setStep] = useState(0);
  
  // Local state for setup inputs
  const [localIp, setLocalIp] = useState(serverIp);

  // Connection testing state
  const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [testMessage, setTestMessage] = useState<string>('');
  const [copied, setCopied] = useState(false);

  // Provisioning animation state
  const [isProvisioning, setIsProvisioning] = useState(false);
  const [provisionStage, setProvisionStage] = useState(0);
  const provisionProgress = useSharedValue(0);
  const spinValue = useSharedValue(0);

  const provisionStages = isTr
    ? [
        'Sistem kuruluyor...',
        'Sunucu ve AI sağlayıcı yapılandırılıyor...',
        'Telemetri katmanı hazırlanıyor...',
        'Sistem hazır!',
      ]
    : [
        'Installing system core...',
        'Configuring server & AI provider...',
        'Preparing telemetry engine...',
        'System ready!',
      ];

  const totalSteps = 5;

  const progressBarStyle = useAnimatedStyle(() => ({
    width: `${provisionProgress.value * 100}%`,
  }));

  const spinnerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spinValue.value}deg` }],
  }));

  const handleNext = async () => {
    if (step < totalSteps - 1) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setStep(step + 1);
    } else if (!isProvisioning) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setServerIp(localIp);
      await AsyncStorage.setItem('HAS_COMPLETED_ONBOARDING', 'true');
      setIsProvisioning(true);
      setProvisionStage(0);
      provisionProgress.value = 0;
      spinValue.value = 0;

      spinValue.value = withRepeat(
        withTiming(360, { duration: 1400, easing: Easing.linear }),
        -1,
        false
      );
      provisionProgress.value = withTiming(1, {
        duration: 2400,
        easing: Easing.inOut(Easing.cubic),
      });

      setTimeout(() => setProvisionStage(1), 650);
      setTimeout(() => setProvisionStage(2), 1400);
      setTimeout(() => {
        cancelAnimation(spinValue);
        spinValue.value = 0;
        setProvisionStage(3);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }, 2350);
      setTimeout(() => {
        router.replace('/(tabs)');
      }, 3300);
    }
  };

  const handleBack = () => {
    if (step > 0) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setStep(step - 1);
    }
  };

  const handleTestConnection = async () => {
    if (!localIp || !localIp.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTestStatus('testing');
    setTestMessage('');

    const result = await testUPSConnection(localIp.trim());
    if (result.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTestStatus('success');
      setTestMessage(result.portName ? `${result.portName}` : '');
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setTestStatus('error');
      setTestMessage(result.message);
    }
  };

  const handleCopyCommand = async () => {
    await Clipboard.setStringAsync(FIREWALL_CMD);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const renderStep = () => {
    switch(step) {
      case 0:
        return (
          <Animated.View 
            entering={FadeInDown.duration(800)} 
            exiting={FadeOut.duration(400)}
            style={styles.stepContainer}
          >
            <View style={[styles.iconContainer, { backgroundColor: 'transparent', overflow: 'hidden' }]}>
              <Image
                source={require('../assets/images/icon.png')}
                style={{ width: 96, height: 96, borderRadius: 24 }}
                resizeMode="cover"
              />
            </View>
            <Text style={[styles.subtitle, { color: palette.primary }]}>{t('onboarding.welcome.subtitle')}</Text>
            <Text style={[styles.title, { color: theme.colors.text.primary }]}>{t('onboarding.welcome.title')}</Text>
            <Text style={[styles.description, { color: theme.colors.text.secondary }]}>{t('onboarding.welcome.description')}</Text>
          </Animated.View>
        );
      case 1:
        return (
          <Animated.View 
            entering={SlideInRight.duration(600)} 
            exiting={SlideOutLeft.duration(600)}
            style={styles.stepContainer}
          >
            <View style={[styles.iconContainer, { backgroundColor: palette.muted }]}>
              <Battery size={48} color={palette.primary} strokeWidth={2.5} />
            </View>
            <Text style={[styles.title, { color: theme.colors.text.primary }]}>{t('onboarding.features.title')}</Text>
            <Text style={[styles.description, { color: theme.colors.text.secondary }]}>{t('onboarding.features.description')}</Text>
            
            {/* Mini Visual Simulation */}
            <View style={styles.visualBox}>
               <View style={styles.visualRow}>
                  <Text style={styles.visualLabel}>GRID_INPUT</Text>
                  <Text style={[styles.visualValue, { color: palette.primary }]}>224.5V</Text>
               </View>
               <View style={styles.visualRow}>
                  <Text style={styles.visualLabel}>LOAD_FACTOR</Text>
                  <Text style={[styles.visualValue, { color: palette.primary }]}>18%</Text>
               </View>
            </View>
          </Animated.View>
        );
      case 2:
        return (
          <Animated.View 
             entering={SlideInRight.duration(600)} 
             exiting={SlideOutLeft.duration(600)}
             style={styles.stepContainer}
          >
            <View style={[styles.iconContainer, { backgroundColor: palette.muted }]}>
              <Brain size={48} color={palette.primary} strokeWidth={2.5} />
            </View>
            <Text style={[styles.title, { color: theme.colors.text.primary }]}>{t('onboarding.neural.title')}</Text>
            <Text style={[styles.description, { color: theme.colors.text.secondary }]}>{t('onboarding.neural.description')}</Text>
            
            <View style={styles.terminalBox}>
              <Terminal size={14} color={palette.primary} />
              <Text style={styles.terminalText}>Initializing neural logic... OK</Text>
              <Text style={styles.terminalText}>Analyzing grid harmonics... OK</Text>
            </View>
          </Animated.View>
        );
      case 3:
        return (
          <Animated.View 
            entering={FadeIn.duration(800)}
            style={styles.stepContainer}
          >
            <View style={[styles.iconContainer, { backgroundColor: palette.muted }]}>
              <ShieldCheck size={48} color={palette.primary} strokeWidth={2.5} />
            </View>
            <Text style={[styles.title, { color: theme.colors.text.primary }]}>{t('onboarding.setup.title')}</Text>
            <Text style={[styles.description, { color: theme.colors.text.secondary }]}>{t('onboarding.setup.description')}</Text>
            
            <View style={styles.form}>
              {/* Server IP Input */}
              <View style={styles.inputGroup}>
                <View style={styles.inputLabelContainer}>
                  <Server size={14} color={palette.primary} />
                  <Text style={[styles.inputLabel, { color: palette.primary }]}>{t('onboarding.setup.server_label')}</Text>
                </View>
                <TextInput
                  style={[styles.input, { color: theme.colors.text.primary, borderColor: theme.colors.border }]}
                  placeholder="192.168.1.XXX"
                  placeholderTextColor={theme.colors.text.tertiary}
                  value={localIp}
                  onChangeText={(val) => {
                    setLocalIp(val);
                    if (testStatus !== 'idle') setTestStatus('idle');
                  }}
                  keyboardType="numeric"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Text style={[styles.inputHelper, { color: theme.colors.text.tertiary }]}>
                  {t('onboarding.setup.server_hint')}
                </Text>

                {/* Connection Test Button */}
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={handleTestConnection}
                  disabled={testStatus === 'testing' || !localIp.trim()}
                  style={[
                    styles.testButton,
                    { 
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)',
                      borderColor: palette.primary + '40',
                      opacity: !localIp.trim() ? 0.5 : 1
                    }
                  ]}
                >
                  {testStatus === 'testing' ? (
                    <ActivityIndicator size="small" color={palette.primary} />
                  ) : (
                    <Wifi size={16} color={palette.primary} />
                  )}
                  <Text style={[styles.testButtonText, { color: palette.primary }]}>
                    {testStatus === 'testing' ? t('onboarding.setup.testing') : t('onboarding.setup.test_button')}
                  </Text>
                </TouchableOpacity>

                {/* Test Result: Success */}
                {testStatus === 'success' && (
                  <Animated.View entering={FadeInDown.duration(400)} style={[styles.testResultBox, styles.testSuccessBox]}>
                    <CheckCircle2 size={18} color="#10b981" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.testSuccessText}>{t('onboarding.setup.test_success')}</Text>
                      {testMessage ? <Text style={styles.testSubText}>{testMessage}</Text> : null}
                    </View>
                  </Animated.View>
                )}

                {/* Test Result: Error & Firewall Guide */}
                {testStatus === 'error' && (
                  <Animated.View entering={FadeInDown.duration(400)} style={[styles.testResultBox, styles.testErrorBox]}>
                    <View style={styles.alertHeader}>
                      <AlertTriangle size={18} color="#ef4444" />
                      <Text style={styles.testErrorText}>{t('onboarding.setup.test_failed')}</Text>
                    </View>
                    <Text style={styles.alertDesc}>{t('onboarding.setup.test_failed_desc')}</Text>
                    
                    {/* Firewall Accordion Box */}
                    <View style={styles.firewallCard}>
                      <Text style={styles.firewallTitle}>
                        🛡️ {t('onboarding.setup.firewall_title')}
                      </Text>
                      <Text style={styles.firewallDesc}>
                        {t('onboarding.setup.firewall_desc')}
                      </Text>

                      <View style={styles.codeSnippetBox}>
                        <Text style={styles.codeSnippetText} numberOfLines={2} ellipsizeMode="middle">
                          {FIREWALL_CMD}
                        </Text>
                      </View>

                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={handleCopyCommand}
                        style={[styles.copyButton, { backgroundColor: copied ? '#10b981' : palette.primary }]}
                      >
                        {copied ? <Check size={14} color="#fff" /> : <Copy size={14} color="#fff" />}
                        <Text style={styles.copyButtonText}>
                          {copied ? t('onboarding.setup.copied') : t('onboarding.setup.copy_command')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </Animated.View>
                )}
              </View>
            </View>
          </Animated.View>
        );
      case 4:
        return (
          <Animated.View
            entering={SlideInRight.duration(450)}
            style={styles.stepContainer}
          >
            <View style={[styles.iconContainer, { backgroundColor: palette.muted }]}>
              <Key size={44} color={palette.primary} strokeWidth={2.5} />
            </View>
            <Text style={[styles.title, { color: theme.colors.text.primary }]}>
              {isTr ? 'AI SAĞLAYICI (BYOK)' : 'AI PROVIDER (BYOK)'}
            </Text>
            <Text style={[styles.description, { color: theme.colors.text.secondary }]}>
              {isTr
                ? 'Yerel Ollama / LM Studio’yu ücretsiz bağlayabilir veya dilerseniz bu adımı geçip daha sonra Ayarlar’dan yapılandırabilirsiniz.'
                : 'Connect local Ollama / LM Studio for free, or skip and configure a provider later in Settings.'}
            </Text>

            <View style={styles.form}>
              <AIProviderSelector />
            </View>
          </Animated.View>
        );
      default:
        return null;
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <LinearGradient
        colors={[palette.primary + '15', 'transparent']}
        style={styles.backgroundGradient}
      />
      
      <SafeAreaView style={styles.safeArea}>
        {isProvisioning ? (
          <Animated.View entering={FadeIn.duration(350)} style={styles.provisionContainer}>
            <View
              style={[
                styles.provisionIconWrap,
                {
                  borderColor: provisionStage === 3 ? '#10b981' : palette.primary + '30',
                  backgroundColor: provisionStage === 3 ? 'rgba(16, 185, 129, 0.14)' : palette.primary + '12',
                },
              ]}
            >
              {provisionStage < 3 ? (
                <Animated.View key="provision-spinner" style={spinnerStyle}>
                  <RefreshCw size={38} color={palette.primary} strokeWidth={2.2} />
                </Animated.View>
              ) : (
                <Animated.View key="provision-check" entering={ZoomIn.springify().damping(12)} style={{ transform: [{ rotate: '0deg' }] }}>
                  <Check size={44} color="#10b981" strokeWidth={3} />
                </Animated.View>
              )}
            </View>

            <Text style={[styles.provisionTitle, { color: theme.colors.text.primary }]}>
              {isTr ? 'SİSTEM HAZIRLANIYOR' : 'INITIALIZING SYSTEM'}
            </Text>

            <Animated.Text
              key={provisionStage}
              entering={FadeInDown.duration(250)}
              style={[
                styles.provisionStageText,
                { color: provisionStage === 3 ? '#10b981' : palette.primary },
              ]}
            >
              {provisionStages[provisionStage]}
            </Animated.Text>

            <View style={[styles.provisionBarTrack, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }]}>
              <Animated.View
                style={[
                  styles.provisionBarFill,
                  { backgroundColor: provisionStage === 3 ? '#10b981' : palette.primary },
                  progressBarStyle,
                ]}
              />
            </View>

            <View style={styles.provisionStepsList}>
              {provisionStages.slice(0, 3).map((label, idx) => {
                const done = provisionStage > idx;
                const active = provisionStage === idx;
                return (
                  <View key={idx} style={styles.provisionStepRow}>
                    <View style={styles.provisionStepIconSlot}>
                      {done ? (
                        <Check size={14} color="#10b981" strokeWidth={3} />
                      ) : (
                        <View
                          style={[
                            styles.provisionStepDot,
                            {
                              backgroundColor: active ? palette.primary : theme.colors.border,
                            },
                          ]}
                        />
                      )}
                    </View>
                    <Text
                      style={[
                        styles.provisionStepLabel,
                        {
                          color: done || active ? theme.colors.text.primary : theme.colors.text.tertiary,
                        },
                      ]}
                    >
                      {label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </Animated.View>
        ) : (
        <KeyboardAvoidingView 
          behavior="padding"
          style={{ flex: 1 }}
        >
          <ScrollView 
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Header / Progress Bar */}
            <View style={styles.progressContainer}>
              {[...Array(totalSteps)].map((_, i) => (
                <View 
                  key={i} 
                  style={[
                    styles.progressDot, 
                    { 
                      backgroundColor: i <= step ? palette.primary : theme.colors.border,
                      width: i === step ? 30 : 8
                    }
                  ]} 
                />
              ))}
            </View>

            {/* Content Area */}
            <View style={styles.content}>
               {renderStep()}
            </View>

            {/* Footer / Buttons */}
            <View style={styles.footer}>
              {step > 0 && (
                <TouchableOpacity 
                   onPress={handleBack}
                   style={[styles.backButton, { borderColor: theme.colors.border }]}
                >
                  <Text style={[styles.backButtonText, { color: theme.colors.text.primary }]}>
                    {t('onboarding.buttons.back')}
                  </Text>
                </TouchableOpacity>
              )}
              
              <TouchableOpacity 
                onPress={handleNext}
                activeOpacity={0.8}
                style={[styles.nextButton, { backgroundColor: palette.primary }]}
              >
                <Text style={styles.nextButtonText}>
                  {step === totalSteps - 1 ? t('onboarding.buttons.start') : t('onboarding.buttons.next')}
                </Text>
                {step < totalSteps - 1 && <ChevronRight size={20} color="white" />}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
        )}
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backgroundGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: height * 0.5,
  },
  provisionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  provisionIconWrap: {
    width: 92,
    height: 92,
    borderRadius: 28,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 28,
  },
  provisionTitle: {
    fontFamily: 'Outfit_900Black',
    fontSize: 20,
    letterSpacing: 1,
    marginBottom: 10,
  },
  provisionStageText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    marginBottom: 24,
    textAlign: 'center',
  },
  provisionBarTrack: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 28,
  },
  provisionBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  provisionStepsList: {
    width: '100%',
    gap: 12,
    paddingHorizontal: 8,
  },
  provisionStepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  provisionStepIconSlot: {
    width: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  provisionStepDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  provisionStepLabel: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 24,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 32,
  },
  progressDot: {
    height: 8,
    borderRadius: 4,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
  },
  stepContainer: {
    alignItems: 'flex-start',
    width: '100%',
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  subtitle: {
    fontFamily: 'Outfit_900Black',
    fontSize: 12,
    letterSpacing: 4,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  title: {
    fontFamily: 'Outfit_800ExtraBold',
    fontSize: 36,
    lineHeight: 44,
    letterSpacing: -1,
    marginBottom: 16,
  },
  description: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 15,
    lineHeight: 22,
    opacity: 0.8,
  },
  visualBox: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 24,
    padding: 20,
    marginTop: 32,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  visualRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  visualLabel: {
    fontFamily: 'Outfit_700Bold',
    fontSize: 10,
    letterSpacing: 2,
    color: 'rgba(255,255,255,0.3)',
  },
  visualValue: {
    fontFamily: 'Outfit_800ExtraBold',
    fontSize: 14,
  },
  terminalBox: {
    width: '100%',
    backgroundColor: '#000',
    borderRadius: 16,
    padding: 16,
    marginTop: 32,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  terminalText: {
    color: '#0f0',
    fontFamily: 'SpaceMono',
    fontSize: 11,
    marginBottom: 4,
  },
  form: {
    width: '100%',
    marginTop: 24,
    gap: 20,
  },
  inputGroup: {
    gap: 8,
    width: '100%',
  },
  inputLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inputLabel: {
    fontFamily: 'Outfit_700Bold',
    fontSize: 11,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  inputHelper: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
    marginBottom: 4,
  },
  input: {
    height: 56,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 20,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 16,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  testButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 6,
  },
  testButtonText: {
    fontFamily: 'Outfit_700Bold',
    fontSize: 12,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  testResultBox: {
    width: '100%',
    borderRadius: 16,
    padding: 16,
    marginTop: 8,
    borderWidth: 1,
  },
  testSuccessBox: {
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderColor: 'rgba(16, 185, 129, 0.3)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  testSuccessText: {
    color: '#10b981',
    fontFamily: 'Outfit_700Bold',
    fontSize: 13,
  },
  testSubText: {
    color: 'rgba(16, 185, 129, 0.8)',
    fontFamily: 'SpaceMono',
    fontSize: 11,
    marginTop: 2,
  },
  testErrorBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.06)',
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  testErrorText: {
    color: '#ef4444',
    fontFamily: 'Outfit_800ExtraBold',
    fontSize: 13,
  },
  alertDesc: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 12,
  },
  firewallCard: {
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  firewallTitle: {
    fontFamily: 'Outfit_700Bold',
    fontSize: 12,
    color: '#fff',
    marginBottom: 4,
  },
  firewallDesc: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.65)',
    lineHeight: 16,
    marginBottom: 8,
  },
  codeSnippetBox: {
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    marginBottom: 10,
  },
  codeSnippetText: {
    fontFamily: 'SpaceMono',
    fontSize: 10,
    color: '#38bdf8',
    lineHeight: 14,
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: 10,
  },
  copyButtonText: {
    fontFamily: 'Outfit_800ExtraBold',
    fontSize: 11,
    color: '#fff',
    letterSpacing: 0.5,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 40,
    paddingBottom: 20,
  },
  backButton: {
    height: 60,
    paddingHorizontal: 24,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backButtonText: {
    fontFamily: 'Outfit_700Bold',
    fontSize: 14,
    textTransform: 'uppercase',
  },
  nextButton: {
    flex: 1,
    height: 64,
    borderRadius: 22,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  nextButtonText: {
    fontFamily: 'Outfit_900Black',
    fontSize: 16,
    color: 'white',
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
});

export default Onboarding;
