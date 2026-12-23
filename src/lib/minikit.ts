import { MiniKit } from '@worldcoin/minikit-js';
import { APP_ID } from './config';

// World App injects window.WorldApp; timing varies (QR-scanner webview can
// inject late) and MiniKitProvider only tries install() once on mount.
// Poll + retry install, and treat a present WorldApp bridge as usable even
// if validateCommands flags the app version.
export function worldAppPresent(): boolean {
  return typeof window !== 'undefined' && Boolean((window as unknown as { WorldApp?: unknown }).WorldApp);
}
export async function ensureMiniKit(timeoutMs = 6000): Promise<boolean> {
  const start = Date.now();
  for (;;) {
    if (MiniKit.isInstalled()) return true;
    if (worldAppPresent()) {
      MiniKit.install(APP_ID);
      if (MiniKit.isInstalled() || worldAppPresent()) return true;
    }
    if (Date.now() - start >= timeoutMs) return worldAppPresent();
    await new Promise((r) => setTimeout(r, 300));
  }
}
