import { getCommunityPreferences } from './palette';

export type DeviceNotificationStatus = NotificationPermission | 'unsupported';

interface MobileNotificationOptions extends NotificationOptions {
  vibrate?: number[];
  renotify?: boolean;
}

interface BadgeNavigator {
  setAppBadge?: (contents?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
}

const PROMPT_DISMISSED_KEY = 'li-device-notif-prompt-dismissed-v1';
const PERMISSION_EVENT = 'luminous-device-notif-permission-change';

export function isDeviceNotificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getDeviceNotificationPermission(): DeviceNotificationStatus {
  if (!isDeviceNotificationsSupported()) return 'unsupported';
  return Notification.permission;
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent.toLowerCase();
  return (
    /iphone|ipad|ipod|android/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function isDeviceNotifPromptDismissed(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(PROMPT_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissDeviceNotifPrompt(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROMPT_DISMISSED_KEY, '1');
  } catch {
    // Ignore storage failures
  }
}

export function subscribePermissionChange(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(PERMISSION_EVENT, listener);
  return () => window.removeEventListener(PERMISSION_EVENT, listener);
}

function notifyPermissionListeners(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PERMISSION_EVENT));
  }
}

export async function requestDeviceNotificationPermission(): Promise<DeviceNotificationStatus> {
  if (!isDeviceNotificationsSupported()) return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    notifyPermissionListeners();
    return result;
  } catch {
    notifyPermissionListeners();
    return Notification.permission;
  }
}

async function getReadyServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const directReg = await navigator.serviceWorker.getRegistration();
    if (directReg) return directReg;
  } catch {
    // Fall through to ready promise
  }
  try {
    const timeout = new Promise<null>((resolve) => {
      window.setTimeout(() => resolve(null), 1500);
    });
    const reg = await Promise.race([navigator.serviceWorker.ready, timeout]);
    return reg;
  } catch {
    return null;
  }
}

export async function showDeviceNotification(input: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  ignorePreference?: boolean;
}): Promise<boolean> {
  if (!isDeviceNotificationsSupported()) return false;
  if (Notification.permission !== 'granted') return false;
  if (!input.ignorePreference && !getCommunityPreferences().deviceNotifications) {
    return false;
  }

  const title = (input.title || 'Luminous Ink').trim().slice(0, 120) || 'Luminous Ink';
  const body = (input.body || 'New activity in Luminous Ink').trim().slice(0, 300);
  const safeUrl =
    input.url && input.url.startsWith('/') && !input.url.startsWith('//')
      ? input.url
      : '/';
  const tag = (input.tag || 'luminous-ink-alert').slice(0, 80);

  const options: MobileNotificationOptions = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag,
    renotify: true,
    vibrate: [180, 90, 180],
    data: { url: safeUrl }
  };

  // ServiceWorkerRegistration.showNotification works reliably on Android Chrome & installed PWAs
  // (where window.Notification constructor throws Illegal constructor on Android).
  try {
    const reg = await getReadyServiceWorkerRegistration();
    if (reg && typeof reg.showNotification === 'function') {
      await reg.showNotification(title, options);
      return true;
    }
  } catch {
    // Fall back to direct Notification if SW isn't ready yet
  }

  try {
    const n = new Notification(title, options);
    n.onclick = () => {
      window.focus();
      if (safeUrl) {
        window.dispatchEvent(new CustomEvent('luminous-sw-navigate', { detail: { url: safeUrl } }));
      }
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

export async function syncAppBadge(unreadCount: number): Promise<void> {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as unknown as BadgeNavigator;
  const safeCount = Math.max(0, Math.floor(unreadCount));
  try {
    if (safeCount > 0 && typeof nav.setAppBadge === 'function') {
      await nav.setAppBadge(safeCount);
    } else if (safeCount === 0 && typeof nav.clearAppBadge === 'function') {
      await nav.clearAppBadge();
    }
  } catch {
    // Ignore on browsers without Badging API
  }
}
