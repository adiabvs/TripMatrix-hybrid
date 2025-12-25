import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useSyncStatus } from '@hooks/useSyncStatus';

/**
 * SyncStatus Component - Shows offline/online status and sync progress
 */
export default function SyncStatus() {
  const { isOnline, isSyncing, queueSize } = useSyncStatus();

  if (isOnline && queueSize === 0 && !isSyncing) {
    return null; // Don't show anything when everything is synced
  }

  return (
    <View style={styles.container}>
      {!isOnline && (
        <View style={styles.offlineContainer}>
          <Text style={styles.offlineText}>Offline</Text>
          {queueSize > 0 && (
            <Text style={styles.queueText}>{queueSize} pending</Text>
          )}
        </View>
      )}
      {isOnline && isSyncing && (
        <View style={styles.syncingContainer}>
          <ActivityIndicator size="small" color="#1976d2" />
          <Text style={styles.syncingText}>Syncing...</Text>
        </View>
      )}
      {isOnline && !isSyncing && queueSize > 0 && (
        <View style={styles.pendingContainer}>
          <Text style={styles.pendingText}>
            {queueSize} item{queueSize !== 1 ? 's' : ''} pending sync
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#f5f5f5',
  },
  offlineContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  offlineText: {
    color: '#d32f2f',
    fontWeight: '600',
  },
  queueText: {
    color: '#757575',
    fontSize: 12,
  },
  syncingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  syncingText: {
    color: '#1976d2',
    fontSize: 12,
  },
  pendingContainer: {
    alignItems: 'center',
  },
  pendingText: {
    color: '#757575',
    fontSize: 12,
  },
});

