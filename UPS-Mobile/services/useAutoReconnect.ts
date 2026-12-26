import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { NetworkStateType, useNetworkState } from 'expo-network';
import { useQueryClient } from '@tanstack/react-query';

/** The UPS is normally out of reach on mobile data. A VPN can still lead to it, so this only explains a failure. */
export const useOnMobileData = () => useNetworkState().type === NetworkStateType.CELLULAR;

/**
 * Reading stops after a failure, so that an unreachable UPS is not asked forever. This asks once more when the
 * network changes and when the app comes back to the front.
 */
export const useAutoReconnect = () => {
  const queryClient = useQueryClient();
  const { type, isConnected } = useNetworkState();
  const last = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!type) return;
    const network = `${type} ${isConnected}`;
    const changed = last.current !== undefined && last.current !== network;
    last.current = network;
    if (!changed || !isConnected) return;
    // A request that still waits on the old network would only fail, so it is given up first
    (async () => {
      for (const queryKey of [['upsData'], ['upsLogs']]) {
        await queryClient.cancelQueries({ queryKey });
        queryClient.refetchQueries({ queryKey, type: 'active' });
      }
    })();
  }, [type, isConnected, queryClient]);

  useEffect(() => {
    const active = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      for (const queryKey of [['upsData'], ['upsLogs']]) {
        queryClient.refetchQueries({ queryKey, type: 'active', predicate: (q) => q.state.status === 'error' });
      }
    });
    return () => active.remove();
  }, [queryClient]);
};
