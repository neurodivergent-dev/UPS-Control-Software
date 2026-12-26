import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ErrorCode, fetchProducts, finishTransaction, getAvailablePurchases, initConnection, Purchase, purchaseErrorListener,
  purchaseUpdatedListener, requestPurchase,
} from 'expo-iap';

/** The one-time product in the Play Console. */
export const PRO_PRODUCT_ID = 'lifetime';

const CACHE = '@ups_pro_owned';
const STORE = Platform.OS === 'android' || Platform.OS === 'ios';

export type BuyResult = { status: 'done' | 'pending' | 'cancelled' } | { status: 'failed'; error: string };

interface SubscriptionContextType {
  isPro: boolean;
  /** The first answer of the store is in, or it could not be reached. */
  isReady: boolean;
  isPurchasing: boolean;
  /** As the store writes it, with the currency. */
  price: string | null;
  buy: () => Promise<BuyResult>;
  /** Reads price and purchases again. True or false tells whether Pro is owned, null that the store did not answer. */
  refresh: () => Promise<boolean | null>;
  enableDevPro: () => void;
  disableDevPro: () => void;
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const [owned, setOwned] = useState(false);
  const [devOverride, setDevOverride] = useState<boolean | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [price, setPrice] = useState<string | null>(null);
  const answer = useRef<((result: BuyResult) => void) | null>(null);
  const priced = useRef(false);
  /** The store has spoken, so the saved state no longer counts. */
  const known = useRef(false);

  const remember = useCallback((pro: boolean) => {
    known.current = true;
    setOwned(pro);
    AsyncStorage.setItem(CACHE, String(pro)).catch(() => {});
  }, []);

  /** Google refunds a purchase that is not acknowledged within three days. A failure is tried again at the next refresh. */
  const accept = useCallback(async (purchase: Purchase) => {
    if ('isAcknowledgedAndroid' in purchase && purchase.isAcknowledgedAndroid) return;
    try {
      await finishTransaction({ purchase, isConsumable: false });
    } catch (e) {
      console.warn('Purchase not acknowledged yet:', e);
    }
  }, []);

  const refresh = useCallback(async () => {
    if (!STORE) return null;
    try {
      await initConnection();
      if (!priced.current) {
        // A missing price must not keep the purchases from being read
        const products = await fetchProducts({ skus: [PRO_PRODUCT_ID], type: 'in-app' }).catch(() => null);
        const found = products?.find((p) => p.id === PRO_PRODUCT_ID);
        if (found) {
          priced.current = true;
          setPrice(found.displayPrice);
        }
      }
      // Everything this app has ever sold is Pro, so any paid purchase counts
      const paid = (await getAvailablePurchases()).filter((p) => p.purchaseState === 'purchased');
      remember(paid.length > 0);
      await Promise.all(paid.map(accept));
      return paid.length > 0;
    } catch (e) {
      console.warn('Store not reached:', e);
      return null;
    }
  }, [accept, remember]);

  useEffect(() => {
    AsyncStorage.getItem(CACHE).then((saved) => {
      if (!known.current && saved === 'true') setOwned(true);
    }).catch(() => {});
    if (!STORE) {
      setIsReady(true);
      return;
    }

    const settle = (result: BuyResult) => {
      answer.current?.(result);
      answer.current = null;
    };
    const bought = purchaseUpdatedListener((purchase) => {
      if (purchase.purchaseState === 'purchased') {
        remember(true);
        accept(purchase);
        settle({ status: 'done' });
      } else {
        settle({ status: 'pending' });
      }
    });
    const failed = purchaseErrorListener((error) => {
      if (error.code === ErrorCode.UserCancelled) settle({ status: 'cancelled' });
      else if (error.code === ErrorCode.Pending || error.code === ErrorCode.DeferredPayment) settle({ status: 'pending' });
      else if (error.code === ErrorCode.AlreadyOwned) refresh().then((pro) => settle(pro ? { status: 'done' } : { status: 'failed', error: error.message }));
      else settle({ status: 'failed', error: error.message });
    });
    refresh().finally(() => setIsReady(true));
    // Catches a pending payment that went through, a refund, and an acknowledgement that failed
    const active = AppState.addEventListener('change', (state) => {
      if (state === 'active' && !answer.current) refresh();
    });
    return () => {
      bought.remove();
      failed.remove();
      active.remove();
    };
  }, [accept, refresh, remember]);

  const buy = useCallback(async (): Promise<BuyResult> => {
    if (answer.current) return { status: 'cancelled' };
    setIsPurchasing(true);
    try {
      // The outcome comes through the listeners; the request itself only fails when the store sheet cannot open
      return await new Promise<BuyResult>((resolve) => {
        answer.current = resolve;
        requestPurchase({
          request: { google: { skus: [PRO_PRODUCT_ID] }, apple: { sku: PRO_PRODUCT_ID } },
          type: 'in-app',
        }).catch((e) => {
          // Its own event usually says more, so that one goes first
          setTimeout(() => {
            if (answer.current !== resolve) return;
            answer.current = null;
            resolve(e?.code === ErrorCode.UserCancelled ? { status: 'cancelled' } : { status: 'failed', error: e?.message ?? '' });
          }, 500);
        });
      });
    } finally {
      setIsPurchasing(false);
    }
  }, []);

  const enableDevPro = useCallback(() => { if (__DEV__) setDevOverride(true); }, []);
  const disableDevPro = useCallback(() => { if (__DEV__) setDevOverride(false); }, []);

  return (
    <SubscriptionContext.Provider value={{ isPro: devOverride ?? owned, isReady, isPurchasing, price, buy, refresh, enableDevPro, disableDevPro }}>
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
