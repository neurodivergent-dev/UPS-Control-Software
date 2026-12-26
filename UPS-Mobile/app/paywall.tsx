import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Svg, { Path, Rect } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { X } from 'lucide-react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { font, space, type, useDesign } from '../constants/design';
import { BLACK, SchemeId, schemes } from '../constants/schemes';
import { useSubscription } from '../contexts/SubscriptionContext';
import { DialMark } from '../components/device/Dial';
import { Key } from '../components/device/Key';
import { Screen } from '../components/device/Screen';
import { Speaker } from '../components/device/Speaker';

const PRIVACY_URL = 'https://metaframe-labs.github.io/PrivacyPolicy/';
const PRO_SCHEMES = (Object.keys(schemes) as SchemeId[]).filter((id) => schemes[id].pro);

/** Width of the device part that stands before each feature. */
const PART = 116;

/** A short piece of the recorder paper from the history screen, feeding step-by-step out of the slot. */
const Paper: React.FC = () => {
  const d = useDesign();
  const reduced = useReducedMotion();
  const feed = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    feed.value = withRepeat(
      withSequence(
        withTiming(0, { duration: 450 }),
        withTiming(-10, { duration: 360, easing: Easing.out(Easing.cubic) }),
        withTiming(-10, { duration: 500 }),
        withTiming(-20, { duration: 360, easing: Easing.out(Easing.cubic) }),
        withTiming(-20, { duration: 500 }),
        withTiming(0, { duration: 600, easing: Easing.inOut(Easing.cubic) }),
      ),
      -1,
      false,
    );
  }, [feed, reduced]);

  const paperStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: feed.value }],
  }));

  const teeth = Array.from({ length: 10 }, (_, i) => `L${96 - (i + 0.5) * 9.6} 121L${96 - (i + 1) * 9.6} 116`).join('');
  return (
    <View style={styles.log}>
      <View style={[styles.slot, d.paper === BLACK && { borderWidth: 1, borderColor: d.idle }]} />
      <View style={styles.strip}>
        <Animated.View style={paperStyle}>
          <Svg width={96} height={121}>
            <Path d={`M0 0H96V116${teeth}Z`} fill="#F4F2EC" />
            {[20, 40, 60, 80, 100].map((y) => <Rect key={y} x={12} y={y - 2} width={72} height={4} fill="#141414" />)}
            <Rect x={60} y={30} width={7} height={20} fill="#D64000" />
            <Rect x={27} y={50} width={7} height={20} fill="#D64000" />
            <Rect x={52} y={70} width={7} height={20} fill="#D64000" />
          </Svg>
        </Animated.View>
        <LinearGradient colors={['rgba(0,0,0,0.42)', 'rgba(0,0,0,0)']} style={styles.shade} />
      </View>
    </View>
  );
};

const BodyTile: React.FC<{ id: SchemeId; index: number; total: number }> = ({ id, index, total }) => {
  const reduced = useReducedMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    const stepMs = 520;
    const restMs = Math.max(0, (total - 1) * stepMs);
    pulse.value = withDelay(
      index * stepMs,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }),
          withTiming(0, { duration: 300, easing: Easing.inOut(Easing.cubic) }),
          withTiming(0, { duration: restMs }),
        ),
        -1,
        false,
      ),
    );
  }, [index, pulse, reduced, total]);

  const tileStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pulse.value * 0.1 }, { translateY: -pulse.value * 2 }],
  }));

  const dialStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${pulse.value * 45}deg` }],
  }));

  return (
    <Animated.View style={[styles.body, { backgroundColor: schemes[id].body }, tileStyle]}>
      <Animated.View style={dialStyle}>
        <DialMark size={22} color={schemes[id].print} />
      </Animated.View>
    </Animated.View>
  );
};

const Bodies: React.FC = () => (
  <View style={styles.bodies}>
    {PRO_SCHEMES.map((id, i) => (
      <BodyTile key={id} id={id} index={i} total={PRO_SCHEMES.length} />
    ))}
  </View>
);

const PARTS = { ai: <Speaker size={PART} speaking />, events: <Paper />, schemes: <Bodies /> };

export default function PaywallScreen() {
  const d = useDesign();
  const { t } = useTranslation();
  const { isPro, isReady, isPurchasing, price, buy, refresh, enableDevPro, disableDevPro } = useSubscription();
  const [message, setMessage] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  const purchase = async () => {
    setMessage(null);
    const result = await buy();
    if (result.status === 'done') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      close();
    } else if (result.status === 'pending') {
      setMessage(t('paywall.pending'));
    } else if (result.status === 'failed') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setMessage(t('paywall.failed', { error: result.error }));
    }
  };

  const restore = async () => {
    setMessage(null);
    const pro = await refresh();
    setMessage(t(pro ? 'paywall.restored' : pro === null ? 'paywall.no_store' : 'paywall.nothing'));
  };

  const retry = async () => {
    setRetrying(true);
    await refresh();
    setRetrying(false);
  };

  return (
    <Screen
      bare
      title={t('paywall.title')}
      action={<Key label={t('paywall.close')} height={48} onPress={close} style={styles.close}>{(color) => <X size={24} color={color} />}</Key>}
    >
      <View>
        {(['ai', 'events', 'schemes'] as const).map((id, i) => (
          <View key={id} style={[styles.feature, i > 0 && { borderTopWidth: 1, borderColor: d.idle }]}>
            <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.part}>{PARTS[id]}</View>
            <View accessible style={styles.flex}>
              <Text style={[styles.name, { color: d.ink }]}>{t(`paywall.${id}.title`, { count: PRO_SCHEMES.length })}</Text>
              <Text style={[styles.text, { color: d.ink }]}>{t(`paywall.${id}.text`)}</Text>
            </View>
          </View>
        ))}
      </View>

      {isPro ? (
        <Text style={[styles.name, styles.centre, { color: d.ink }]}>{t('paywall.active')}</Text>
      ) : price ? (
        <>
          <View accessible style={styles.offer}>
            <View style={styles.flex}>
              <Text style={[styles.name, { color: d.ink }]}>{t('paywall.lifetime')}</Text>
              <Text style={[styles.text, { color: d.ink }]}>{t('paywall.once')}</Text>
            </View>
            <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} style={[styles.price, { color: d.ink }]}>{price}</Text>
          </View>
          <Key accent label={t('paywall.buy')} height={68} busy={isPurchasing} onPress={purchase} />
          <Text style={[styles.note, { color: d.ink }]}>{t('paywall.own_key')}</Text>
        </>
      ) : isReady ? (
        <>
          <Text style={[styles.text, styles.centre, { color: d.ink }]}>{t('paywall.no_prices')}</Text>
          <Key accent label={t('paywall.retry')} height={68} busy={retrying} onPress={retry} />
        </>
      ) : (
        <ActivityIndicator color={d.ink} />
      )}

      {message && <Text accessibilityLiveRegion="polite" style={[styles.text, styles.centre, { color: d.ink }]}>{message}</Text>}

      {__DEV__ && <Key label={isPro ? 'DEV: Pro off' : 'DEV: Pro on'} onPress={isPro ? disableDevPro : enableDevPro} />}

      <View style={styles.foot}>
        {!isPro && (
          <Pressable accessibilityRole="button" disabled={isPurchasing} onPress={restore} style={styles.link}>
            <Text style={[styles.small, { color: d.ink }]}>{t('paywall.restore')}</Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL)} style={styles.link}>
          <Text style={[styles.small, { color: d.ink }]}>{t('settings.privacy')}</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  close: { width: 48 },
  text: { fontFamily: font.regular, fontSize: type.label, lineHeight: 24 },
  centre: { textAlign: 'center' },
  name: { fontFamily: font.bold, fontSize: 22, lineHeight: 30, letterSpacing: -0.4 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: space.l, paddingVertical: 14 },
  part: { width: PART, alignItems: 'center' },
  log: { width: 112, alignItems: 'center' },
  slot: { width: 112, height: 12, borderRadius: 6, backgroundColor: '#0C0C0C' },
  strip: { marginTop: -6, height: 101, overflow: 'hidden' },
  shade: { position: 'absolute', left: 0, right: 0, top: 0, height: 14 },
  bodies: { width: PART, flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  body: { width: 34, height: 48, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', alignItems: 'center', justifyContent: 'center', boxShadow: '0px 3px 5px rgba(0,0,0,0.3)' },
  offer: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  price: { flexShrink: 1, fontFamily: font.bold, fontSize: 34, lineHeight: 42, letterSpacing: -0.8 },
  note: { fontFamily: font.regular, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  foot: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: space.s },
  link: { minHeight: 48, justifyContent: 'center' },
  small: { fontFamily: font.regular, fontSize: 16, lineHeight: 22, textDecorationLine: 'underline' },
});
