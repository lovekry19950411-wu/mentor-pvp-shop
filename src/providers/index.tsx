'use client';
import { MiniKitProvider } from '@worldcoin/minikit-js/minikit-provider';
import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';
import { APP_ID } from '@/lib/config';

// Eruda is dev-only. Loading it with ssr:false around the whole tree forced
// BAILOUT_TO_CLIENT_SIDE_RENDERING, so plain browsers got an empty white page
// until JS ran (and forever if a chunk failed). In production render the
// tree directly so the shop is server-rendered HTML.
const ErudaProvider =
  process.env.NODE_ENV === 'production'
    ? ({ children }: { children: ReactNode }) => <>{children}</>
    : dynamic(
        () => import('@/providers/Eruda').then((c) => c.ErudaProvider),
        { ssr: false },
      );

// Define props for ClientProviders
interface ClientProvidersProps { children: ReactNode; }

/**
 * ClientProvider wraps the app with essential context providers.
 *
 * - ErudaProvider:
 *     - Should be used only in development.
 *     - Enables an in-browser console for logging and debugging.
 *
 * - MiniKitProvider:
 *     - Required for MiniKit functionality.
 *
 * This component ensures both providers are available to all child components.
 */
export default function ClientProviders({ children }: ClientProvidersProps) {
  return (
    <ErudaProvider>
      <MiniKitProvider props={{ appId: APP_ID }}>
        {children}
      </MiniKitProvider>
    </ErudaProvider>
  );
}
