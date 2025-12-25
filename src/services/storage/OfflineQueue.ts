import StorageService from './StorageService';
import type { OfflineAction } from '@types';

/**
 * Offline Queue Service - Manages queue of actions to sync when online
 */
class OfflineQueue {
  private static readonly QUEUE_KEY = 'offline_queue';

  /**
   * Add an action to the offline queue
   */
  async addAction(action: Omit<OfflineAction, 'id' | 'timestamp'>): Promise<void> {
    const queue = await this.getQueue();
    const newAction: OfflineAction = {
      ...action,
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
    };
    queue.push(newAction);
    await StorageService.set(OfflineQueue.QUEUE_KEY, queue);
  }

  /**
   * Get all queued actions
   */
  async getQueue(): Promise<OfflineAction[]> {
    const queue = await StorageService.get<OfflineAction[]>(OfflineQueue.QUEUE_KEY);
    return queue || [];
  }

  /**
   * Remove an action from the queue
   */
  async removeAction(actionId: string): Promise<void> {
    const queue = await this.getQueue();
    const filtered = queue.filter((action) => action.id !== actionId);
    await StorageService.set(OfflineQueue.QUEUE_KEY, filtered);
  }

  /**
   * Clear all actions from the queue
   */
  async clearQueue(): Promise<void> {
    await StorageService.remove(OfflineQueue.QUEUE_KEY);
  }

  /**
   * Get queue size
   */
  async getQueueSize(): Promise<number> {
    const queue = await this.getQueue();
    return queue.length;
  }
}

export default new OfflineQueue();

