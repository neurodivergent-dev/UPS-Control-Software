import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import {
  X,
  Crown,
  Brain,
  History,
  Palette,
  Check,
  RotateCcw,
  Sparkles,
} from 'lucide-react-native';
import { useTheme } from '../contexts/ThemeContext';
import { useSubscription } from '../contexts/SubscriptionContext';

export default function PaywallScreen() {
  const insets = useSafeAreaInsets();
  const { i18n } = useTranslation();
  const isTr = i18n.language === 'tr';
  const { theme, isDark, palette } = useTheme();
  const {
    isPro,
    isConfigured,
    configError,
    isPurchasing,
    packages,
    purchasePackage,
    restorePurchases,
    refreshStatus,
    enableDevPro,
    disableDevPro,
  } = useSubscription();

  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    if (packages.length > 1) {
      const annualIndex = packages.findIndex(
        (p) => p.packageType === 'ANNUAL' || p.identifier.toLowerCase().includes('annual')
      );
      if (annualIndex >= 0) setSelectedIdx(annualIndex);
    }
  }, [packages]);

  const features = isTr
    ? [
        {
          icon: Brain,
          title: 'Bulut AI Sağlayıcıları (BYOK)',
          desc: 'Groq, Gemini, Claude, OpenAI, xAI, DeepSeek ve OpenRouter ile sınırsız sohbet ve analiz (Ollama & LM Studio ücretsiz).',
        },
        {
          icon: History,
          title: 'Tam Olay Kayıtları Geçmişi',
          desc: 'Şebeke kesintileri, voltaj dalgalanmaları ve tüm UPS olay geçmişine tam erişim.',
        },
        {
          icon: Palette,
          title: '30+ Premium Tema & Kart Işınları',
          desc: 'Tüm cyberpunk/neon renk paletleri ve dönen lazer çerçeve efekti.',
        },
      ]
    : [
        {
          icon: Brain,
          title: 'Cloud AI Providers (BYOK)',
          desc: 'Unlock Groq, Gemini, Claude, OpenAI, xAI, DeepSeek & OpenRouter (Ollama & LM Studio stay free).',
        },
        {
          icon: History,
          title: 'Full Event Logs History',
          desc: 'Complete access to grid outages, voltage anomalies, and UPS event timeline.',
        },
        {
          icon: Palette,
          title: '30+ Premium Themes & Glow Rays',
          desc: 'Unlock every neon/cyberpunk palette and rotating border glow effects.',
        },
      ];

  const handlePurchase = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (packages.length === 0) {
      Alert.alert(
        isTr ? 'Paket Bulunamadı' : 'No Packages Available',
        configError
          ? configError
          : isConfigured
            ? isTr
              ? 'RevenueCat bağlandı ancak aktif bir Offering/Package bulunamadı. RevenueCat panelinde Test Store veya Google Play ürününü Current Offering olarak ekleyin.'
              : 'RevenueCat is configured, but no active Offering/Package was returned. Make sure an Offering with packages is set as Current in RevenueCat.'
            : isTr
              ? 'RevenueCat native modülü başlatılamadı (Expo Go yerine dev/release build gerekir).'
              : 'RevenueCat native SDK could not initialize (requires a dev/release build, not Expo Go).'
      );
      return;
    }

    const pkg = packages[selectedIdx] || packages[0];
    const res = await purchasePackage(pkg);
    if (res.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } else if (res.error) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(isTr ? 'Satın Alma Hatası' : 'Purchase Error', res.error);
    }
  };

  const handleRestore = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const res = await restorePurchases();
    if (res.isPro) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        isTr ? 'Geri Yüklendi' : 'Restored',
        isTr ? 'Pro üyeliğiniz aktif edildi.' : 'Your Pro membership has been restored.'
      );
      router.back();
    } else {
      Alert.alert(
        isTr ? 'Bilgi' : 'Info',
        res.error || (isTr ? 'Aktif Pro aboneliği bulunamadı.' : 'No active Pro subscription found.')
      );
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <LinearGradient
        colors={[palette.primary + '25', 'transparent']}
        style={styles.topGlow}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <View style={[styles.proPill, { backgroundColor: palette.primary + '20', borderColor: palette.primary + '50' }]}>
            <Crown size={14} color={palette.primary} />
            <Text style={[styles.proPillText, { color: palette.primary }]}>
              UPS CONTROL PRO
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => router.back()}
            style={[
              styles.closeBtn,
              { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' },
            ]}
          >
            <X size={20} color={theme.colors.text.primary} />
          </TouchableOpacity>
        </View>

        <Text style={[styles.title, { color: theme.colors.text.primary }]}>
          {isTr ? 'Tam Kontrolün Kilidini Aç' : 'Unlock Full Power Control'}
        </Text>
        <Text style={[styles.subtitle, { color: theme.colors.text.tertiary }]}>
          {isTr
            ? 'AI donanım analizi, tam olay geçmişi ve tüm özel temalarla UPS yönetimini zirveye taşı.'
            : 'Take UPS monitoring further with AI diagnostics, full event history, and all custom themes.'}
        </Text>

        <View style={styles.featuresList}>
          {features.map((feat, i) => {
            const Icon = feat.icon;
            return (
              <View
                key={i}
                style={[
                  styles.featureCard,
                  {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)',
                    borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
                  },
                ]}
              >
                <View style={[styles.featureIcon, { backgroundColor: palette.primary + '1A' }]}>
                  <Icon size={20} color={palette.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.featureTitle, { color: theme.colors.text.primary }]}>
                    {feat.title}
                  </Text>
                  <Text style={[styles.featureDesc, { color: theme.colors.text.tertiary }]}>
                    {feat.desc}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* Packages */}
        <View style={styles.packagesList}>
          {packages.length > 0 ? (
            packages.map((pkg, idx) => {
              const selected = idx === selectedIdx;
              return (
                <TouchableOpacity
                  key={pkg.identifier}
                  activeOpacity={0.8}
                  onPress={() => setSelectedIdx(idx)}
                  style={[
                    styles.packageCard,
                    {
                      borderColor: selected ? palette.primary : theme.colors.border,
                      backgroundColor: selected
                        ? palette.primary + '12'
                        : isDark
                          ? 'rgba(255,255,255,0.02)'
                          : 'rgba(0,0,0,0.02)',
                    },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.pkgTitle, { color: theme.colors.text.primary }]}>
                      {pkg.product.title}
                    </Text>
                    <Text style={[styles.pkgDesc, { color: theme.colors.text.tertiary }]}>
                      {pkg.product.description}
                    </Text>
                  </View>
                  <Text style={[styles.pkgPrice, { color: palette.primary }]}>
                    {pkg.product.priceString}
                  </Text>
                  <View
                    style={[
                      styles.pkgCheck,
                      {
                        backgroundColor: selected ? palette.primary : 'transparent',
                        borderColor: selected ? palette.primary : theme.colors.border,
                      },
                    ]}
                  >
                    {selected && <Check size={12} color="#fff" strokeWidth={3} />}
                  </View>
                </TouchableOpacity>
              );
            })
          ) : (
            <View
              style={[
                styles.packageCard,
                {
                  borderColor: palette.primary + '50',
                  backgroundColor: palette.primary + '10',
                },
              ]}
            >
              <Sparkles size={18} color={palette.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.pkgTitle, { color: theme.colors.text.primary }]}>
                  {isTr ? 'UPS Control Pro Planı' : 'UPS Control Pro Plan'}
                </Text>
                <Text style={[styles.pkgDesc, { color: theme.colors.text.tertiary }]}>
                  {isTr
                    ? 'Google Play / RevenueCat ürünleri bağlandığında fiyatlar burada otomatik görünür.'
                    : 'Live pricing appears here automatically once RevenueCat offerings are linked.'}
                </Text>
              </View>
            </View>
          )}
        </View>

        {isPro ? (
          <View style={[styles.activeBanner, { backgroundColor: 'rgba(16, 185, 129, 0.14)' }]}>
            <Check size={18} color="#10b981" />
            <Text style={styles.activeBannerText}>
              {isTr ? 'Pro Üyeliğiniz Aktif' : 'Pro Membership Active'}
            </Text>
          </View>
        ) : (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handlePurchase}
            disabled={isPurchasing}
            style={styles.ctaWrap}
          >
            <LinearGradient
              colors={palette.gradient as [string, string]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.ctaButton}
            >
              {isPurchasing ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Crown size={18} color="#fff" />
                  <Text style={styles.ctaText}>
                    {isTr ? 'PRO’YA GEÇ' : 'UPGRADE TO PRO'}
                  </Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          onPress={handleRestore}
          disabled={isPurchasing}
          style={styles.restoreBtn}
        >
          <RotateCcw size={14} color={theme.colors.text.tertiary} />
          <Text style={[styles.restoreText, { color: theme.colors.text.tertiary }]}>
            {isTr ? 'Satın Alımları Geri Yükle' : 'Restore Purchases'}
          </Text>
        </TouchableOpacity>

        {__DEV__ && (
          <TouchableOpacity
            onPress={() => {
              if (isPro) {
                disableDevPro();
              } else {
                enableDevPro();
                router.back();
              }
            }}
            style={styles.restoreBtn}
          >
            <Text style={[styles.restoreText, { color: isPro ? '#EF4444' : palette.primary }]}>
              {isPro
                ? (isTr ? 'DEV: Pro Üyeliği Kaldır' : 'DEV: Revoke Test Pro')
                : (isTr ? 'DEV: Test Pro Aktifleştir' : 'DEV: Activate Test Pro')}
            </Text>
          </TouchableOpacity>
        )}

        <View style={{ alignItems: 'center', marginTop: 12, gap: 6 }}>
          <TouchableOpacity
            onPress={() => Linking.openURL('https://metaframe-labs.github.io/PrivacyPolicy/')}
            hitSlop={{ top: 6, bottom: 6, left: 10, right: 10 }}
          >
            <Text style={{ color: palette.primary, fontFamily: 'Outfit_600SemiBold', fontSize: 12, textDecorationLine: 'underline' }}>
              {isTr ? 'Gizlilik Politikası (Privacy Policy)' : 'Privacy Policy'}
            </Text>
          </TouchableOpacity>
          <Text style={{ color: theme.colors.text.tertiary, fontFamily: 'Outfit_500Medium', fontSize: 11 }}>
            Built by MetaFrame Labs
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 260,
  },
  scrollContent: {
    paddingHorizontal: 20,
    flexGrow: 1,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  proPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  proPillText: {
    fontFamily: 'Outfit_800ExtraBold',
    fontSize: 11,
    letterSpacing: 1.2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontFamily: 'Outfit_900Black',
    fontSize: 28,
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 24,
  },
  featuresList: {
    gap: 12,
    marginBottom: 24,
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
  },
  featureIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
  },
  featureTitle: {
    fontFamily: 'Outfit_700Bold',
    fontSize: 14,
    marginBottom: 3,
  },
  featureDesc: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    lineHeight: 17,
  },
  packagesList: {
    gap: 10,
    marginBottom: 22,
  },
  packageCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  pkgTitle: {
    fontFamily: 'Outfit_700Bold',
    fontSize: 15,
  },
  pkgDesc: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    marginTop: 2,
  },
  pkgPrice: {
    fontFamily: 'Outfit_800ExtraBold',
    fontSize: 16,
  },
  pkgCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ctaWrap: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 14,
  },
  ctaButton: {
    height: 54,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  ctaText: {
    color: '#FFFFFF',
    fontFamily: 'Outfit_900Black',
    fontSize: 14,
    letterSpacing: 1.2,
  },
  activeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    marginBottom: 14,
  },
  activeBannerText: {
    color: '#10b981',
    fontFamily: 'Outfit_800ExtraBold',
    fontSize: 14,
  },
  restoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  restoreText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
  },
});
