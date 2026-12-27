import { registerSW } from 'virtual:pwa-register';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type PWAPlatform =
  | 'ios-safari'
  | 'ipados-safari'
  | 'android'
  | 'desktop-chromium'
  | 'desktop-safari'
  | 'other';

export interface PWAStateSnapshot {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  isIOS: boolean;
  platform: PWAPlatform;
  offlineReady: boolean;
  needRefresh: boolean;
  swRegistered: boolean;
}

let deferredPromptRef: BeforeInstallPromptEvent | null = null;
let offlineReadyState = false;
let needRefreshState = false;
let swRegisteredState = false;
let updateSWFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let initialized = false;

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore listener errors
    }
  });
}

export function detectPlatform(): PWAPlatform {
  if (typeof window === 'undefined') return 'other';
  const ua = window.navigator.userAgent.toLowerCase();
  const maxTouch = window.navigator.maxTouchPoints || 0;

  if (/iphone|ipod/.test(ua)) return 'ios-safari';
  if (/ipad/.test(ua) || (/macintosh/.test(ua) && maxTouch > 1)) return 'ipados-safari';
  if (/android/.test(ua)) return 'android';
  if (/macintosh/.test(ua) && /safari/.test(ua) && !/chrome|crios|edg|opr|firefox/.test(ua)) {
    return 'desktop-safari';
  }
  if (/chrome|edg|opr|brave/.test(ua)) return 'desktop-chromium';
  return 'other';
}

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

/**
 * Initializes global PWA listeners and service worker registration early at app boot
 * so `beforeinstallprompt` is never missed before React hydrates.
 */
export function initPWASupport(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferredPromptRef = e as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    deferredPromptRef = null;
    notify();
  });

  // Listen for display-mode changes (e.g., browser tab transitions to standalone window)
  try {
    const mq = window.matchMedia('(display-mode: standalone)');
    if (mq.addEventListener) {
      mq.addEventListener('change', notify);
    }
  } catch {
    // ignore older browsers
  }

  // Register Vite PWA Service Worker (active in production builds)
  if ('serviceWorker' in navigator && !import.meta.env.DEV) {
    try {
      updateSWFn = registerSW({
        immediate: true,
        onRegisteredSW(_swUrl, registration) {
          swRegisteredState = true;
          notify();
          // Periodically check for updates every 60 minutes while open
          if (registration) {
            setInterval(() => {
              registration.update().catch(() => {});
            }, 60 * 60 * 1000);
          }
        },
        onOfflineReady() {
          offlineReadyState = true;
          notify();
        },
        onNeedRefresh() {
          needRefreshState = true;
          notify();
        },
        onRegisterError() {
          swRegisteredState = false;
          notify();
        },
      });
    } catch {
      // Service worker registration optional in non-supported contexts
    }
  }
}

export function subscribePWAState(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function getPWAState(): PWAStateSnapshot {
  const platform = detectPlatform();
  return {
    deferredPrompt: deferredPromptRef,
    isInstalled: isStandaloneMode(),
    isIOS: platform === 'ios-safari' || platform === 'ipados-safari',
    platform,
    offlineReady: offlineReadyState,
    needRefresh: needRefreshState,
    swRegistered: swRegisteredState,
  };
}

export async function triggerPWAInstall(): Promise<boolean> {
  if (!deferredPromptRef) return false;
  await deferredPromptRef.prompt();
  const { outcome } = await deferredPromptRef.userChoice;
  if (outcome === 'accepted') {
    deferredPromptRef = null;
    notify();
    return true;
  }
  return false;
}

export async function applyPWAUpdate(): Promise<void> {
  if (updateSWFn) {
    needRefreshState = false;
    notify();
    await updateSWFn(true);
  } else {
    window.location.reload();
  }
}

export function dismissPWAUpdateBanner(): void {
  needRefreshState = false;
  offlineReadyState = false;
  notify();
}
