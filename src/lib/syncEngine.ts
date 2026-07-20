import { Saree, QueuedAction } from "../types";
import { getApiUrl } from "./api";

const SAREES_CACHE_KEY = "cached_saree_catalogue";
const SYNC_QUEUE_KEY = "saree_sync_queue";

export function getOfflineSarees(): Saree[] {
  try {
    const cached = localStorage.getItem(SAREES_CACHE_KEY);
    return cached ? JSON.parse(cached) : [];
  } catch (e) {
    console.error("Failed to read cached sarees:", e);
    return [];
  }
}

export function setOfflineSarees(sarees: Saree[]) {
  try {
    localStorage.setItem(SAREES_CACHE_KEY, JSON.stringify(sarees));
  } catch (e) {
    console.error("Failed to cache sarees:", e);
  }
}

export function getSyncQueue(): QueuedAction[] {
  try {
    const queue = localStorage.getItem(SYNC_QUEUE_KEY);
    return queue ? JSON.parse(queue) : [];
  } catch (e) {
    console.error("Failed to read sync queue:", e);
    return [];
  }
}

export function setSyncQueue(queue: QueuedAction[]) {
  try {
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
  } catch (e) {
    console.error("Failed to update sync queue:", e);
  }
}

export function addToSyncQueue(action: Omit<QueuedAction, "id" | "createdAt">) {
  const queue = getSyncQueue();
  const newAction: QueuedAction = {
    ...action,
    id: `queue_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    createdAt: Date.now(),
  };
  queue.push(newAction);
  setSyncQueue(queue);
  return newAction;
}

export function removeFromSyncQueue(id: string) {
  const queue = getSyncQueue();
  const updated = queue.filter((item) => item.id !== id);
  setSyncQueue(updated);
}

// Perform active background sync when internet is active
export async function syncQueueToServer(onProgressUpdate?: (message: string) => void): Promise<{ success: boolean; syncedCount: number; error?: string }> {
  const queue = getSyncQueue();
  if (queue.length === 0) {
    return { success: true, syncedCount: 0 };
  }

  // Double check actual online status
  if (!navigator.onLine) {
    return { success: false, syncedCount: 0, error: "Device is currently offline" };
  }

  const currentUsername = localStorage.getItem("saree_sku_auth_username") || "staff";
  let syncedCount = 0;
  onProgressUpdate?.(`Syncing ${queue.length} pending offline additions/updates...`);

  // Process FIFO (First-In, First-Out)
  for (const action of [...queue]) {
    try {
      if (action.type === "ADD") {
        onProgressUpdate?.(`Uploading offline saree SKU: ${action.sku}...`);
        const response = await fetch(getApiUrl("/api/sarees/add"), {
          method: "POST",
          headers: { 
            "Content-Type": "application/json",
            "x-user-username": currentUsername
          },
          body: JSON.stringify({
            sku: action.sku,
            imageBase64: action.imageBase64,
            updateExisting: action.updateExisting,
          }),
        });
        const res = await response.json();
        if (res.success) {
          removeFromSyncQueue(action.id);
          syncedCount++;
        } else {
          console.error("Failed to sync ADD action:", res.error);
          return { success: false, syncedCount, error: res.error };
        }
      } else if (action.type === "EDIT") {
        onProgressUpdate?.(`Updating SKU of saree: ${action.sku}...`);
        const response = await fetch(getApiUrl(`/api/sarees/${action.targetId}`), {
          method: "PUT",
          headers: { 
            "Content-Type": "application/json",
            "x-user-username": currentUsername
          },
          body: JSON.stringify({ sku: action.sku }),
        });
        const res = await response.json();
        if (res.success) {
          removeFromSyncQueue(action.id);
          syncedCount++;
        } else {
          console.error("Failed to sync EDIT action:", res.error);
          return { success: false, syncedCount, error: res.error };
        }
      } else if (action.type === "DELETE") {
        onProgressUpdate?.(`Deleting saree from cloud database...`);
        const response = await fetch(getApiUrl(`/api/sarees/${action.targetId}`), {
          method: "DELETE",
          headers: {
            "x-user-username": currentUsername
          }
        });
        const res = await response.json();
        if (res.success || response.status === 404) {
          // If 404, it was already deleted on the server, so we can safely remove it from the queue
          removeFromSyncQueue(action.id);
          syncedCount++;
        } else {
          console.error("Failed to sync DELETE action:", res.error);
          return { success: false, syncedCount, error: res.error };
        }
      } else if (action.type === "BATCH_ADD") {
        onProgressUpdate?.(`Uploading batch PDF crops...`);
        const response = await fetch(getApiUrl("/api/sarees/import-cropped"), {
          method: "POST",
          headers: { 
            "Content-Type": "application/json",
            "x-user-username": currentUsername
          },
          body: JSON.stringify({ items: action.items }),
        });
        const res = await response.json();
        if (res.success) {
          removeFromSyncQueue(action.id);
          syncedCount++;
        } else {
          console.error("Failed to sync BATCH_ADD action:", res.error);
          return { success: false, syncedCount, error: res.error };
        }
      }
    } catch (err: any) {
      console.error("Sync network failure:", err);
      return { success: false, syncedCount, error: "Network connection lost during sync. Will retry automatically." };
    }
  }

  return { success: true, syncedCount };
}
