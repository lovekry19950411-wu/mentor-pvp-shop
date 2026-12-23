// Public identifiers (not secrets). NEXT_PUBLIC_* vars in wrangler.jsonc are
// runtime-only and are NOT inlined into the client bundle at build time, so
// MiniKit.install(undefined) made World App fall back to the old app
// ("AI VS YOU") in the login sheet. Keep literal fallbacks here.
export const APP_ID =
  process.env.NEXT_PUBLIC_APP_ID || 'app_848250fc49736eca13dd4962f974e5cc';
export const PAY_RECEIVER =
  process.env.NEXT_PUBLIC_PAY_RECEIVER ||
  '0x8bfe4647304e9564c48f4457e5082275f200042f';

export const RP_ID = process.env.RP_ID || 'rp_09c23832f18f6a8a';
