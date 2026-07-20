export interface SareeMetadata {
  colors: string[];
  style: string;
  description: string;
}

export interface Saree {
  id: string;
  sku: string;
  imageName: string; // The backend path: [id].jpg
  createdAt: number;
  metadata?: SareeMetadata;
  isOfflineTemp?: boolean; // Flag if it hasn't synced to server yet
}

export interface MatchResult {
  id: string;
  sku: string;
  percentage: number;
  reason: string;
  imageName: string; // From the backend
  createdAt: number;
}

export interface OCRItem {
  sku: string;
  box: [number, number, number, number]; // [ymin, xmin, ymax, xmax]
}

export interface CropCandidate {
  id: string;
  sku: string;
  imageBase64: string;
  selected: boolean;
}

export interface QueuedAction {
  id: string; // Unique queue item ID
  type: "ADD" | "EDIT" | "DELETE" | "BATCH_ADD";
  targetId?: string; // The saree ID being edited or deleted
  sku?: string; // For manual add/edit
  imageBase64?: string; // For manual add
  updateExisting?: boolean; // For manual add update
  items?: { sku: string; imageBase64: string; updateExisting?: boolean }[]; // For batch add
  createdAt: number;
}

export interface UserAccount {
  id: string;
  username: string;
  fullName: string;
  role: "Staff" | "Admin";
  createdAt: number;
}

export interface AuditLog {
  id: string;
  username: string;
  action: string;
  details: string;
  createdAt: number;
}
