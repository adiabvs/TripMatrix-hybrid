import { useEffect, useState } from 'react';
import SyncService from '@services/sync/SyncService';
import NetInfo from '@react-native-community/netinfo';

/**
 * Hook to get sync status
 */
export function useSyncStatus() {
  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [queueSize, setQueueSize] = useState(0);

  useEffect(() => {
    // Check initial network state
    NetInfo.fetch().then((state) => {
      setIsOnline(state.isConnected ?? false);
    });

    // Listen to network changes
    const unsubscribeNetInfo = NetInfo.addEventListener((state) => {
      setIsOnline(state.isConnected ?? false);
    });

    // Listen to sync status
    const unsubscribeSync = SyncService.addSyncListener((syncing) => {
      setIsSyncing(syncing);
    });

    // Update queue size periodically
    const updateQueueSize = async () => {
      const size = await SyncService.getQueueSize();
      setQueueSize(size);
    };

    updateQueueSize();
    const interval = setInterval(updateQueueSize, 5000);

    return () => {
      unsubscribeNetInfo();
      unsubscribeSync();
      clearInterval(interval);
    };
  }, []);

  return { isOnline, isSyncing, queueSize };
}

