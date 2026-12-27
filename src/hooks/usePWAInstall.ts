import { useEffect, useState } from 'react';
import {
  applyPWAUpdate,
  dismissPWAUpdateBanner,
  getPWAState,
  PWAPlatform,
  subscribePWAState,
  triggerPWAInstall,
} from '../lib/pwa';

export function usePWAInstall() {
  const [state, setState] = useState(getPWAState);

  useEffect(() => {
    setState(getPWAState());
    return subscribePWAState(() => {
      setState(getPWAState());
    });
  }, []);

  return {
    isInstallable: !!state.deferredPrompt,
    isInstalled: state.isInstalled,
    isIOS: state.isIOS,
    platform: state.platform as PWAPlatform,
    offlineReady: state.offlineReady,
    needRefresh: state.needRefresh,
    swRegistered: state.swRegistered,
    install: triggerPWAInstall,
    applyUpdate: applyPWAUpdate,
    dismissBanner: dismissPWAUpdateBanner,
  };
}
