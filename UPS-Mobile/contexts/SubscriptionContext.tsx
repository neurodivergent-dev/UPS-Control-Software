import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Platform } from 'react-native';
import Purchases, {
  CustomerInfo,
  LOG_LEVEL,
  PurchasesOffering,
  PurchasesPackage,
} from 'react-native-purchases';

// RevenueCat Entitlement ID configured in your RevenueCat dashboard
export const PRO_ENTITLEMENT_ID = 'pro';

// Set EXPO_PUBLIC_RC_ANDROID_KEY / EXPO_PUBLIC_RC_IOS_KEY in .env (and EAS Environment Variables for cloud builds)
const RC_API_KEY = Platform.select({
  android: process.env.EXPO_PUBLIC_RC_ANDROID_KEY || '',
  ios: process.env.EXPO_PUBLIC_RC_IOS_KEY || '',
  default: '',
});

interface SubscriptionContextType {
  isPro: boolean;
  isReady: boolean;
  isConfigured: boolean;
  configError: string | null;
  isPurchasing: boolean;
  currentOffering: PurchasesOffering | null;
  packages: PurchasesPackage[];
  purchasePackage: (pkg: PurchasesPackage) => Promise<{ success: boolean; error?: string }>;
  restorePurchases: () => Promise<{ success: boolean; isPro: boolean; error?: string }>;
  refreshStatus: () => Promise<void>;
  enableDevPro: () => void;
  disableDevPro: () => void;
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const [isPro, setIsPro] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [currentOffering, setCurrentOffering] = useState<PurchasesOffering | null>(null);
  const [packages, setPackages] = useState<PurchasesPackage[]>([]);
  const [isConfigured, setIsConfigured] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);
  const [devOverride, setDevOverride] = useState<boolean | null>(null);

  const applyCustomerInfo = useCallback((info: CustomerInfo | null | undefined) => {
    const hasNamedEntitlement = Boolean(info?.entitlements?.active?.[PRO_ENTITLEMENT_ID]);
    const hasAnyEntitlement = Object.keys(info?.entitlements?.active || {}).length > 0;
    const hasActiveSub = (info?.activeSubscriptions?.length ?? 0) > 0;
    const hasNonSubTx = (info?.nonSubscriptionTransactions?.length ?? 0) > 0;
    const active = hasNamedEntitlement || hasAnyEntitlement || hasActiveSub || hasNonSubTx;
    if (devOverride === null) {
      setIsPro(active);
    }
    return active;
  }, [devOverride]);

  const extractPackages = (offerings: Awaited<ReturnType<typeof Purchases.getOfferings>>) => {
    const current = offerings.current ?? Object.values(offerings.all || {})[0] ?? null;
    setCurrentOffering(current);
    setPackages(current?.availablePackages ?? []);
  };

  const refreshStatus = useCallback(async () => {
    if (!isConfigured) return;
    try {
      const [info, offerings] = await Promise.all([
        Purchases.getCustomerInfo(),
        Purchases.getOfferings(),
      ]);
      applyCustomerInfo(info);
      extractPackages(offerings);
      setConfigError(null);
    } catch (e: any) {
      setConfigError(e?.message || 'Failed to load offerings');
      console.warn('RevenueCat refresh failed:', e);
    }
  }, [applyCustomerInfo, isConfigured]);

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      if (!RC_API_KEY || Platform.OS === 'web') {
        setConfigError(Platform.OS === 'web' ? 'Web is not supported' : 'Missing RevenueCat API key');
        setIsReady(true);
        return;
      }

      try {
        if (__DEV__) {
          Purchases.setLogLevel(LOG_LEVEL.WARN);
        }
        Purchases.configure({ apiKey: RC_API_KEY });
        if (!mounted) return;
        setIsConfigured(true);

        const [info, offerings] = await Promise.all([
          Purchases.getCustomerInfo(),
          Purchases.getOfferings(),
        ]);
        if (!mounted) return;
        applyCustomerInfo(info);
        extractPackages(offerings);
        setConfigError(null);
      } catch (e: any) {
        if (mounted) {
          setConfigError(e?.message || 'RevenueCat native module unavailable');
        }
        console.warn('RevenueCat init skipped:', e);
      } finally {
        if (mounted) setIsReady(true);
      }
    };

    init();

    const listener = (info: CustomerInfo) => {
      if (mounted) applyCustomerInfo(info);
    };
    if (RC_API_KEY && Platform.OS !== 'web') {
      Purchases.addCustomerInfoUpdateListener(listener);
    }

    return () => {
      mounted = false;
      if (RC_API_KEY && Platform.OS !== 'web') {
        Purchases.removeCustomerInfoUpdateListener(listener);
      }
    };
  }, [applyCustomerInfo]);

  const purchasePackage = useCallback(
    async (pkg: PurchasesPackage): Promise<{ success: boolean; error?: string }> => {
      if (!isConfigured) {
        return { success: false, error: 'RevenueCat API key is not configured yet.' };
      }
      setIsPurchasing(true);
      try {
        const { customerInfo } = await Purchases.purchasePackage(pkg);
        setDevOverride(null);
        const hasNamedEntitlement = Boolean(customerInfo?.entitlements?.active?.[PRO_ENTITLEMENT_ID]);
        const hasAnyEntitlement = Object.keys(customerInfo?.entitlements?.active || {}).length > 0;
        const hasActiveSub = (customerInfo?.activeSubscriptions?.length ?? 0) > 0;
        const hasNonSubTx = (customerInfo?.nonSubscriptionTransactions?.length ?? 0) > 0;
        const active = hasNamedEntitlement || hasAnyEntitlement || hasActiveSub || hasNonSubTx;
        setIsPro(active);
        if (!active) {
          return {
            success: false,
            error: 'Purchase completed, but no active entitlement or subscription was attached to this product in RevenueCat.',
          };
        }
        return { success: true };
      } catch (e: any) {
        if (e?.userCancelled) {
          return { success: false };
        }
        return { success: false, error: e?.message || 'Purchase failed' };
      } finally {
        setIsPurchasing(false);
      }
    },
    [applyCustomerInfo, isConfigured]
  );

  const restorePurchases = useCallback(async (): Promise<{
    success: boolean;
    isPro: boolean;
    error?: string;
  }> => {
    if (!isConfigured) {
      return { success: false, isPro: false, error: 'RevenueCat API key is not configured yet.' };
    }
    setIsPurchasing(true);
    try {
      const info = await Purchases.restorePurchases();
      const active = applyCustomerInfo(info);
      return { success: true, isPro: active };
    } catch (e: any) {
      return { success: false, isPro: false, error: e?.message || 'Restore failed' };
    } finally {
      setIsPurchasing(false);
    }
  }, [applyCustomerInfo, isConfigured]);

  const enableDevPro = useCallback(() => {
    if (__DEV__) {
      setDevOverride(true);
      setIsPro(true);
    }
  }, []);

  const disableDevPro = useCallback(() => {
    if (__DEV__) {
      setDevOverride(false);
      setIsPro(false);
    }
  }, []);

  return (
    <SubscriptionContext.Provider
      value={{
        isPro,
        isReady,
        isConfigured,
        configError,
        isPurchasing,
        currentOffering,
        packages,
        purchasePackage,
        restorePurchases,
        refreshStatus,
        enableDevPro,
        disableDevPro,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription() {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return ctx;
}
