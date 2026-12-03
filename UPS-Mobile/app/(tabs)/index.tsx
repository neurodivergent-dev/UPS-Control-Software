import React, { useEffect, useState, useMemo } from 'react';
import { StyleSheet, View, Text, ScrollView, Dimensions, ActivityIndicator, Platform, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Power, Activity, Fan, Layers, Clock, Shield, Cpu, Terminal, Battery, Zap, Thermometer, WifiOff, Copy, Check, RefreshCw, Settings as SettingsIcon, AlertTriangle } from 'lucide-react-native';
import { useUPSData } from '../../services/upsService';
import { useTranslation } from 'react-i18next';
import Animated, {
   FadeIn,
   FadeInUp,
   FadeInDown,
   useSharedValue,
   useAnimatedStyle,
   withTiming,
   withRepeat,
   withSequence
} from 'react-native-reanimated';
import { useTheme } from '../../contexts/ThemeContext';
import { Svg, Path, Defs, LinearGradient as SvgGradient, Stop, Rect } from 'react-native-svg';

const { width } = Dimensions.get('window');

// Yardımcı: Koyu/Derin Gradiyent Renk Üretici (Siyah -> Accent)
const getDeepColors = (palette: any, isDark: boolean): readonly [string, string] => {
   return isDark
      ? ['#020617', palette.primary + '15']
      : ['#FFFFFF', palette.primary + '08'];
};

import { GlowCard } from '../../components/GlowCard';

// 1. BATTERY STATION
const BatteryMonitor = ({ capacity, remainTime, voltage, temperature, theme, palette, isDark }: any) => {
   const { t } = useTranslation();
   const cap = parseInt(capacity) || 0;
   const hours = Math.floor(remainTime / 60);
   const mins = remainTime % 60;

   return (
      <GlowCard palette={palette} isDark={isDark} borderRadius={32}>
         <View style={styles.batteryMainCard}>
            <View style={styles.batteryMainHeader}>
               <View style={styles.bTitleRow}>
                  <Battery size={16} color={palette.primary} strokeWidth={2.5} />
                  <Text style={[styles.bTitleText, { color: isDark ? palette.primary : '#000', fontFamily: 'Outfit_700Bold' }]}>{t('dashboard.battery.title')}</Text>
               </View>
               <View style={[styles.bStatusBadge, { backgroundColor: palette.primary + '15' }]}>
                  <Text style={[styles.bStatusText, { color: palette.primary, fontFamily: 'Outfit_900Black' }]}>{t('dashboard.battery.status')}</Text>
               </View>
            </View>

            <View style={styles.bContentRow}>
               <View style={styles.bValueColumn}>
                  <Text style={[styles.bPercentValue, { color: isDark ? '#fff' : '#000', fontFamily: 'Outfit_900Black' }]}>{cap}%</Text>
                  <View style={styles.bRuntimeRow}>
                     <Clock size={12} color={palette.primary + '80'} />
                     <Text style={[styles.bRuntimeText, { color: isDark ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.6)', fontFamily: 'Outfit_700Bold' }]}>
                        {t('dashboard.battery.remaining', { hours, mins })}
                     </Text>
                  </View>
               </View>
               <View style={styles.bVisualColumn}>
                  <Svg width={70} height={90} viewBox="0 0 80 100">
                     <Defs>
                        <SvgGradient id="batGrad" x1="0" y1="1" x2="0" y2="0">
                           <Stop offset="0" stopColor={palette.primary} />
                           <Stop offset="1" stopColor={palette.secondary} />
                        </SvgGradient>
                     </Defs>
                     <Rect x="10" y="10" width="60" height="80" rx="8" fill="transparent" stroke={palette.primary + '30'} strokeWidth="2" />
                     <Rect x="30" y="2" width="20" height="8" rx="2" fill={palette.primary + '30'} />
                     <Rect x="15" y={90 - (cap * 0.7)} width="50" height={cap * 0.7} rx="5" fill="url(#batGrad)" />
                  </Svg>
               </View>
            </View>

            <View style={[styles.bFooterGrid, { borderTopColor: palette.primary + '10' }]}>
               <View style={styles.bFooterItem}>
                  <Zap size={14} color={palette.primary} />
                  <Text style={[styles.bFooterValue, { color: isDark ? '#fff' : '#000' }]}>{parseFloat(voltage)}V</Text>
               </View>
               <View style={styles.bFooterItem}>
                  <Thermometer size={14} color={palette.primary} />
                  <Text style={[styles.bFooterValue, { color: isDark ? '#fff' : '#000' }]}>{parseInt(temperature || '0')}°C</Text>
               </View>
            </View>
         </View>
      </GlowCard>
   );
};

// 2. VOLTAGE MONITOR (FIXED FOR THEME ENGINE)
const VoltageDisplay = ({ voltage, frequency, theme, palette, isDark }: any) => {
   const { t } = useTranslation();
   const currentV = parseFloat(voltage) || 0;
   const [history, setHistory] = useState<number[]>([currentV, currentV, currentV, currentV, currentV]);

   useEffect(() => {
      if (currentV > 0) setHistory(prev => [...prev.slice(-9), currentV]);
   }, [currentV]);

   const minV = Math.min(...history).toFixed(1);
   const maxV = Math.max(...history).toFixed(1);
   const avgV = (history.reduce((a, b) => a + b, 0) / history.length).toFixed(1);

   const chartWidth = width - 80;
   const chartHeight = 58;
   const points = history.map((v, i) => ({
      x: (i / (history.length - 1)) * chartWidth,
      y: chartHeight - ((v - 180) / (260 - 180)) * chartHeight
   }));

   const d = `M 0 ${chartHeight} ${points.map(p => `L ${p.x} ${p.y}`).join(' ')} L ${chartWidth} ${chartHeight} Z`;

   return (
      <GlowCard palette={palette} isDark={isDark} borderRadius={28}>
         <View style={styles.voltageCard}>
            <View style={styles.voltageHeader}>
               <View style={styles.vTitleRow}>
                  <View style={[styles.vDot, { backgroundColor: palette.primary }]} />
                  <Text style={[styles.vLabel, { color: palette.primary, fontFamily: 'Outfit_700Bold' }]}>{t('dashboard.voltage.title')}</Text>
               </View>
               <View style={[styles.vFreqBadge, { backgroundColor: palette.primary + '15' }]}>
                  <Text style={[styles.vFreqText, { color: palette.primary, fontFamily: 'Outfit_700Bold' }]}>{parseFloat(frequency)} Hz</Text>
               </View>
            </View>

            <View style={styles.vMainRow}>
               <Text style={[styles.vMainValue, { color: isDark ? '#fff' : '#000', fontFamily: 'Outfit_900Black' }]}>{currentV}</Text>
               <Text style={[styles.vMainUnit, { color: palette.primary + '60', fontFamily: 'Outfit_700Bold' }]}>{t('dashboard.voltage.unit')}</Text>
            </View>

            <View style={styles.vStatsGrid}>
               <View style={[styles.vStatBox, { backgroundColor: palette.primary + '10' }]}>
                  <Text style={[styles.vStatLabel, { color: palette.primary + '60' }]}>{t('dashboard.voltage.min')}</Text>
                  <Text style={[styles.vStatValue, { color: isDark ? '#fff' : '#000' }]}>{minV}V</Text>
               </View>
               <View style={[styles.vStatBox, { backgroundColor: palette.primary + '20' }]}>
                  <Text style={[styles.vStatLabel, { color: palette.primary }]}>{t('dashboard.voltage.avg')}</Text>
                  <Text style={[styles.vStatValue, { color: palette.primary }]}>{avgV}V</Text>
               </View>
               <View style={[styles.vStatBox, { backgroundColor: palette.primary + '10' }]}>
                  <Text style={[styles.vStatLabel, { color: palette.primary + '60' }]}>{t('dashboard.voltage.max')}</Text>
                  <Text style={[styles.vStatValue, { color: isDark ? '#fff' : '#000' }]}>{maxV}V</Text>
               </View>
            </View>

            <View style={styles.vChartContainer}>
               <Svg width={chartWidth} height={chartHeight}>
                  <Defs>
                     <SvgGradient id="vGrad" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={palette.primary} stopOpacity="0.5" />
                        <Stop offset="1" stopColor={palette.primary} stopOpacity="0" />
                     </SvgGradient>
                  </Defs>
                  <Path d={d} fill="url(#vGrad)" stroke={palette.primary} strokeWidth="2.5" />
               </Svg>
            </View>

            <View style={[styles.vFooter, { borderTopColor: palette.primary + '10' }]}>
               <Text style={[styles.vFooterLabel, { color: palette.primary + '60' }]}>{t('dashboard.voltage.footer')}</Text>
               <Text style={[styles.vFooterLabel, { color: palette.primary + '60' }]}>{t('dashboard.voltage.samples', { count: history.length })}</Text>
            </View>
         </View>
      </GlowCard>
   );
};

// 3. TECH GRID CARDS
const TechCard = ({ icon: Icon, label, value, unit, delay, isDark, palette }: any) => {
   const numericValue = parseFloat(value) || 0;
   
   const getBarWidth = () => {
      if (unit === '%') return `${Math.min(numericValue, 100)}%`;
      if (unit === 'VAC') return `${Math.min((numericValue / 250) * 100, 100)}%`;
      if (unit === '°C') return `${Math.min((numericValue / 80) * 100, 100)}%`;
      if (unit === 'A') return `${Math.min((numericValue / 20) * 100, 100)}%`;
      return '0%';
   };

   return (
      <Animated.View entering={FadeInUp.delay(delay)} style={styles.techCardWrapper}>
         <GlowCard palette={palette} isDark={isDark} borderRadius={24}>
            <View style={styles.techCard}>
               <View style={styles.techCardHeader}>
                  <View style={[styles.techIconBg, { backgroundColor: palette.primary + '10' }]}>
                     <Icon size={14} color={palette.primary} strokeWidth={2.5} />
                  </View>
                  <Text style={[styles.techLabel, { color: isDark ? palette.primary + '80' : 'rgba(0,0,0,0.4)', fontFamily: 'Outfit_700Bold' }]}>{label.toUpperCase()}</Text>
               </View>
               <View style={styles.techContent}>
                  <Text style={[styles.techValue, { color: isDark ? '#fff' : '#000', fontFamily: 'Outfit_700Bold' }]}>{value}</Text>
                  <Text style={[styles.techUnit, { color: palette.primary, fontFamily: 'Outfit_800ExtraBold' }]}>{unit}</Text>
               </View>
               <View style={[styles.techCardFooter, { borderTopColor: palette.primary + '10' }]}>
                  <View style={[styles.techBar, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }]}>
                     <LinearGradient
                        colors={palette.gradient as any}
                        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                        style={[styles.techBarFill, { width: getBarWidth() as any }]}
                     />
                  </View>
               </View>
            </View>
         </GlowCard>
      </Animated.View>
   );
};

const PulseBadge = ({ color }: { color: string }) => {
   const opacity = useSharedValue(1);

   useEffect(() => {
      opacity.value = withRepeat(
         withSequence(
            withTiming(0.4, { duration: 800 }),
            withTiming(1, { duration: 800 })
         ),
         -1,
         true
      );
   }, []);

   const animatedStyle = useAnimatedStyle(() => ({
      opacity: opacity.value,
   }));

   return <Animated.View style={[styles.statusPulse, { backgroundColor: color }, animatedStyle]} />;
};

const FIREWALL_CMD = 'netsh advfirewall firewall add rule name="UPS ViewPower" dir=in action=allow protocol=TCP localport=15178';

export default function MonitorScreen() {
   const { theme, isDark, palette, apiKey, modelId, serverIp, upsModel, setUpsModel } = useTheme();
   const { t } = useTranslation();
   const { data, isLoading, isError, error, refetch, isFetching } = useUPSData(serverIp);
   const [time, setTime] = useState(new Date());
   const [bypassError, setBypassError] = useState(false);
   const [copied, setCopied] = useState(false);
   const insets = useSafeAreaInsets();

   useEffect(() => {
      const devName = data?.workInfo?.deviceName?.trim();
      if (devName && devName !== upsModel) {
         setUpsModel(devName);
      }
   }, [data?.workInfo?.deviceName, upsModel, setUpsModel]);

   useEffect(() => {
      const timer = setInterval(() => setTime(new Date()), 1000);
      return () => clearInterval(timer);
   }, []);

   const handleCopyCommand = async () => {
      await Clipboard.setStringAsync(FIREWALL_CMD);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
   };

   if (isLoading && !data) {
      return (
         <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
            <ActivityIndicator color={palette.primary} size="large" />
            <Text style={{ marginTop: 16, fontFamily: 'Outfit_600SemiBold', color: theme.colors.text.tertiary, fontSize: 13 }}>
               UPS-CORE Bağlanıyor... ({serverIp}:15178)
            </Text>
         </View>
      );
   }

   // Full Connection Failure / Instructions Screen (when initial load fails)
   if (!data && isError && !bypassError) {
      return (
         <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <ScrollView
               contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 40 }]}
               showsVerticalScrollIndicator={false}
            >
               <Animated.View entering={FadeInDown.duration(600)} style={styles.errorContainer}>
                  <View style={[styles.errorIconBox, { backgroundColor: 'rgba(239, 68, 68, 0.1)' }]}>
                     <WifiOff size={40} color="#ef4444" strokeWidth={2.2} />
                  </View>

                  <Text style={[styles.errorTitle, { color: theme.colors.text.primary }]}>
                     {t('dashboard.connection_error.title')}
                  </Text>

                  <View style={styles.errorBadgeRow}>
                     <View style={[styles.badgeItem, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }]}>
                        <Text style={[styles.badgeLabel, { color: theme.colors.text.tertiary }]}>
                           {t('dashboard.connection_error.target')}
                        </Text>
                        <Text style={[styles.badgeValue, { color: palette.primary }]}>
                           http://{serverIp}:15178
                        </Text>
                     </View>
                  </View>

                  <Text style={styles.errorReasonText}>
                     {t('dashboard.connection_error.reason')}
                  </Text>

                  {/* Step-by-Step Troubleshooting Card */}
                  <View style={[styles.guideCard, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)', borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }]}>
                     <Text style={[styles.guideHeader, { color: palette.primary }]}>
                        📋 {t('dashboard.connection_error.guide_title')}
                     </Text>

                     <View style={styles.stepItem}>
                        <Text style={[styles.stepItemTitle, { color: theme.colors.text.primary }]}>
                           1. {t('dashboard.connection_error.step1_title')}
                        </Text>
                        <Text style={[styles.stepItemDesc, { color: theme.colors.text.secondary }]}>
                           {t('dashboard.connection_error.step1_desc')}
                        </Text>
                     </View>

                     <View style={styles.stepItem}>
                        <Text style={[styles.stepItemTitle, { color: theme.colors.text.primary }]}>
                           2. {t('dashboard.connection_error.step2_title')}
                        </Text>
                        <Text style={[styles.stepItemDesc, { color: theme.colors.text.secondary }]}>
                           {t('dashboard.connection_error.step2_desc')}
                        </Text>
                     </View>

                     <View style={styles.stepItem}>
                        <Text style={[styles.stepItemTitle, { color: '#ef4444' }]}>
                           3. {t('dashboard.connection_error.step3_title')}
                        </Text>
                        <Text style={[styles.stepItemDesc, { color: theme.colors.text.secondary }]}>
                           {t('dashboard.connection_error.step3_desc')}
                        </Text>
                        
                        <View style={styles.codeSnippetBox}>
                           <Text style={styles.codeSnippetText} numberOfLines={2} ellipsizeMode="middle">
                              {FIREWALL_CMD}
                           </Text>
                        </View>

                        <TouchableOpacity
                           activeOpacity={0.8}
                           onPress={handleCopyCommand}
                           style={[styles.copyCmdButton, { backgroundColor: copied ? '#10b981' : palette.primary }]}
                        >
                           {copied ? <Check size={14} color="#fff" /> : <Copy size={14} color="#fff" />}
                           <Text style={styles.copyCmdButtonText}>
                              {copied ? t('dashboard.connection_error.copied') : t('dashboard.connection_error.copy_command')}
                           </Text>
                        </TouchableOpacity>
                     </View>

                     <View style={styles.stepItem}>
                        <Text style={[styles.stepItemTitle, { color: theme.colors.text.primary }]}>
                           4. {t('dashboard.connection_error.step4_title')}
                        </Text>
                        <Text style={[styles.stepItemDesc, { color: theme.colors.text.secondary }]}>
                           {t('dashboard.connection_error.step4_desc')}
                        </Text>
                     </View>
                  </View>

                  {/* Actions */}
                  <View style={styles.actionButtonGroup}>
                     <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                           Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                           refetch();
                        }}
                        disabled={isFetching}
                        style={[styles.mainRetryButton, { backgroundColor: palette.primary }]}
                     >
                        {isFetching ? (
                           <ActivityIndicator size="small" color="#fff" />
                        ) : (
                           <RefreshCw size={18} color="#fff" />
                        )}
                        <Text style={styles.mainRetryButtonText}>
                           {t('dashboard.connection_error.retry_button')}
                        </Text>
                     </TouchableOpacity>

                     <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => router.push('/(tabs)/settings')}
                        style={[styles.secondaryButton, { borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)' }]}
                     >
                        <SettingsIcon size={16} color={theme.colors.text.primary} />
                        <Text style={[styles.secondaryButtonText, { color: theme.colors.text.primary }]}>
                           {t('dashboard.connection_error.change_ip')}
                        </Text>
                     </TouchableOpacity>

                     <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => setBypassError(true)}
                        style={styles.bypassLink}
                     >
                        <Text style={[styles.bypassLinkText, { color: theme.colors.text.tertiary }]}>
                           {t('dashboard.connection_error.view_cached')}
                        </Text>
                     </TouchableOpacity>
                  </View>
               </Animated.View>
            </ScrollView>
         </View>
      );
   }

   const workInfo = data?.workInfo;
   const isOnline = workInfo?.workMode === 'Power on' || workInfo?.workMode === 'Online';

   return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
         <View style={[styles.auroraContainer, { opacity: isDark ? 0.3 : 0.1 }]}>
            <LinearGradient colors={[palette.primary + '20', palette.primary + '00'] as any} style={styles.aurora1} />
            <LinearGradient colors={[palette.secondary + '15', palette.secondary + '00'] as any} style={styles.aurora2} />
         </View>

         <ScrollView
            contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 40 }]}
            showsVerticalScrollIndicator={false}
         >
            <Animated.View entering={FadeIn} style={styles.header}>
               <View>
                  <View style={styles.statusBadge}>
                     <PulseBadge color={isOnline ? palette.primary : '#F59E0B'} />
                     <Text style={[styles.statusText, { color: isOnline ? palette.primary : '#F59E0B', fontFamily: 'Outfit_900Black' }]}>
                        {isOnline ? 'SYSTEM ONLINE' : 'SYSTEM OFFLINE'}
                     </Text>
                  </View>
                  <Text style={[styles.title, { color: theme.colors.text.primary, fontFamily: 'Outfit_800ExtraBold' }]}>UPS CONTROL</Text>
               </View>
               <View style={[styles.timeBox, { backgroundColor: isDark ? 'rgba(15, 23, 42, 0.6)' : '#fff', borderColor: palette.primary + '20' }]}>
                  <Text style={[styles.timeText, { color: theme.colors.text.primary, fontFamily: 'Outfit_700Bold' }]}>
                     {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
               </View>
            </Animated.View>

            {isError && (
               <Animated.View entering={FadeInDown} style={styles.warningBanner}>
                  <WifiOff size={14} color="#f59e0b" />
                  <Text style={styles.warningBannerText}>
                     {t('dashboard.connection_error.banner_warning')}
                  </Text>
                  <TouchableOpacity 
                     onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        refetch();
                     }}
                     style={styles.bannerRetryBtn}
                  >
                     <RefreshCw size={12} color="#f59e0b" />
                     <Text style={styles.bannerRetryText}>
                        {t('dashboard.connection_error.banner_reconnect')}
                     </Text>
                  </TouchableOpacity>
               </Animated.View>
            )}

            {/* 1. BATTERY STATION */}
            <Animated.View entering={FadeInUp.delay(100)} style={styles.sectionMargin}>
               <BatteryMonitor
                  capacity={workInfo?.batteryCapacity || '0'}
                  remainTime={workInfo?.batteryRemainTime || 0}
                  voltage={workInfo?.batteryVoltage || '0'}
                  temperature={workInfo?.temperatureView || '0'}
                  theme={theme} palette={palette} isDark={isDark}
               />
            </Animated.View>

            {/* 2. VOLTAGE MONITOR (NOW THEMED) */}
            <Animated.View entering={FadeInUp.delay(200)} style={styles.sectionMargin}>
               <VoltageDisplay
                  voltage={workInfo?.inputVoltage || '0'} frequency={workInfo?.inputFrequency || '0'}
                  theme={theme} palette={palette} isDark={isDark}
               />
            </Animated.View>

            {/* 3. GRID CARDS */}
            <View style={styles.grid}>
               <TechCard icon={Power} label={t('dashboard.cards.output_voltage')} value={parseFloat(workInfo?.outputVoltage || '0').toString()} unit="VAC" isDark={isDark} palette={palette} delay={300} />
               <TechCard icon={Activity} label={t('dashboard.cards.system_flow')} value={parseFloat(workInfo?.outputCurrent || '0').toString()} unit="A" isDark={isDark} palette={palette} delay={400} />
               <TechCard icon={Fan} label={t('dashboard.cards.thermal_core')} value={parseFloat(workInfo?.temperatureView || '0').toString()} unit="°C" isDark={isDark} palette={palette} delay={500} />
               <TechCard icon={Layers} label={t('dashboard.cards.active_load')} value={parseInt(workInfo?.outputLoadPercent || '0').toString()} unit="%" isDark={isDark} palette={palette} delay={600} />
            </View>

         </ScrollView>
      </View>
   );
}

const styles = StyleSheet.create({
   container: { flex: 1 },
   auroraContainer: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
   aurora1: { position: 'absolute', top: -100, right: -100, width: 300, height: 300, borderRadius: 150 },
   aurora2: { position: 'absolute', bottom: -100, left: -100, width: 300, height: 300, borderRadius: 150 },
   scrollContent: { paddingHorizontal: 20 },
   header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
   statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
   statusPulse: { width: 8, height: 8, borderRadius: 4 },
   statusText: { fontSize: 9, letterSpacing: 2 },
   title: { fontSize: 28, letterSpacing: -1.2 },
   timeBox: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, borderWidth: 1.5 },
   timeText: { fontSize: 13 },
   sectionMargin: { marginBottom: 14 },
   batteryMainCard: { borderRadius: 28, padding: 18, borderWidth: 1.5 },
   batteryMainHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
   bTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
   bTitleText: { fontSize: 12, letterSpacing: 1 },
   bStatusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
   bStatusText: { fontSize: 8, letterSpacing: 1.5 },
   bContentRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
   bValueColumn: { gap: 4 },
   bPercentValue: { fontSize: 50, letterSpacing: -3 },
   bRuntimeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
   bRuntimeText: { fontSize: 10, letterSpacing: 0.5 },
   bVisualColumn: { width: 70, alignItems: 'center' },
   bFooterGrid: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 12, gap: 12 },
   bFooterItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
   bFooterValue: { fontSize: 14, fontFamily: 'Outfit_700Bold' },
   voltageCard: { borderRadius: 28, padding: 18, borderWidth: 1.5 },
   voltageHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
   vTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
   vDot: { width: 8, height: 8, borderRadius: 4 },
   vLabel: { fontSize: 10, letterSpacing: 1 },
   vFreqBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
   vFreqText: { fontSize: 12 },
   vMainRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginBottom: 12 },
   vMainValue: { fontSize: 44, letterSpacing: -2.5 },
   vMainUnit: { fontSize: 12, letterSpacing: 1 },
   vStatsGrid: { flexDirection: 'row', gap: 10, marginBottom: 12 },
   vStatBox: { flex: 1, padding: 10, borderRadius: 12, alignItems: 'center', paddingVertical: 10 },
   vStatLabel: { fontSize: 8, fontFamily: 'Outfit_700Bold', marginBottom: 4 },
   vStatValue: { fontSize: 14, fontFamily: 'Outfit_700Bold' },
   vChartContainer: { height: 58, marginBottom: 10, alignItems: 'center' },
   vFooter: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, paddingTop: 10 },
   vFooterLabel: { fontSize: 8, fontFamily: 'Outfit_700Bold', letterSpacing: 0.5 },
   grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
   techCardWrapper: { width: (width - 52) / 2 },
   techCard: { borderRadius: 24, padding: 20, borderWidth: 1.5 },
   techCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
   techIconBg: { width: 28, height: 28, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
   techLabel: { fontSize: 8, fontFamily: 'Outfit_700Bold', letterSpacing: 1 },
   techContent: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginBottom: 14 },
   techValue: { fontSize: 24 },
   techUnit: { fontSize: 10 },
   techCardFooter: { paddingTop: 14, borderTopWidth: 1 },
   techBar: { height: 4, borderRadius: 2, overflow: 'hidden' },
   techBarFill: { height: '100%', borderRadius: 2 },
   center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
   errorContainer: {
      alignItems: 'center',
      paddingHorizontal: 12,
   },
   errorIconBox: {
      width: 80,
      height: 80,
      borderRadius: 24,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 16,
   },
   errorTitle: {
      fontFamily: 'Outfit_800ExtraBold',
      fontSize: 22,
      letterSpacing: -0.5,
      textAlign: 'center',
      marginBottom: 12,
   },
   errorBadgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 8,
   },
   badgeItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 10,
   },
   badgeLabel: {
      fontFamily: 'Outfit_700Bold',
      fontSize: 10,
      letterSpacing: 1,
   },
   badgeValue: {
      fontFamily: 'SpaceMono',
      fontSize: 11,
   },
   errorReasonText: {
      fontFamily: 'Outfit_500Medium',
      fontSize: 12,
      color: '#ef4444',
      marginBottom: 20,
      textAlign: 'center',
   },
   guideCard: {
      width: '100%',
      borderRadius: 20,
      padding: 18,
      borderWidth: 1,
      marginBottom: 24,
   },
   guideHeader: {
      fontFamily: 'Outfit_800ExtraBold',
      fontSize: 13,
      letterSpacing: 1,
      textTransform: 'uppercase',
      marginBottom: 16,
   },
   stepItem: {
      marginBottom: 16,
   },
   stepItemTitle: {
      fontFamily: 'Outfit_700Bold',
      fontSize: 13,
      marginBottom: 4,
   },
   stepItemDesc: {
      fontFamily: 'Outfit_400Regular',
      fontSize: 12,
      lineHeight: 18,
   },
   codeSnippetBox: {
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      padding: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.1)',
      marginTop: 8,
      marginBottom: 8,
   },
   codeSnippetText: {
      fontFamily: 'SpaceMono',
      fontSize: 10,
      color: '#38bdf8',
      lineHeight: 14,
   },
   copyCmdButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      height: 38,
      borderRadius: 10,
   },
   copyCmdButtonText: {
      fontFamily: 'Outfit_800ExtraBold',
      fontSize: 11,
      color: '#fff',
      letterSpacing: 0.5,
   },
   actionButtonGroup: {
      width: '100%',
      gap: 12,
   },
   mainRetryButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      height: 56,
      borderRadius: 18,
   },
   mainRetryButtonText: {
      fontFamily: 'Outfit_900Black',
      fontSize: 14,
      color: '#fff',
      letterSpacing: 1,
      textTransform: 'uppercase',
   },
   secondaryButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      height: 50,
      borderRadius: 16,
      borderWidth: 1,
   },
   secondaryButtonText: {
      fontFamily: 'Outfit_700Bold',
      fontSize: 13,
      letterSpacing: 0.5,
   },
   bypassLink: {
      alignItems: 'center',
      paddingVertical: 8,
   },
   bypassLinkText: {
      fontFamily: 'Outfit_600SemiBold',
      fontSize: 12,
      textDecorationLine: 'underline',
   },
   warningBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: 'rgba(245, 158, 11, 0.12)',
      borderColor: 'rgba(245, 158, 11, 0.3)',
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 8,
      marginBottom: 16,
      gap: 8,
   },
   warningBannerText: {
      flex: 1,
      fontFamily: 'Outfit_600SemiBold',
      fontSize: 11,
      color: '#f59e0b',
   },
   bannerRetryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
      backgroundColor: 'rgba(245, 158, 11, 0.2)',
   },
   bannerRetryText: {
      fontFamily: 'Outfit_700Bold',
      fontSize: 10,
      color: '#f59e0b',
   },
});
