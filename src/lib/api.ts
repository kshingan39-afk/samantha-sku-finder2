import { Capacitor } from "@capacitor/core";

// Deployed backend production URL for native Android app
const CLOUD_BACKEND_URL = "https://ais-pre-k6yecl6r5zsaiuajc5q4i5-107969398914.asia-southeast1.run.app";

export function getBaseUrl(): string {
  if (Capacitor.isNativePlatform()) {
    return CLOUD_BACKEND_URL;
  }
  return window.location.origin;
}

export function getApiUrl(path: string): string {
  const base = getBaseUrl();
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${cleanPath}`;
}
