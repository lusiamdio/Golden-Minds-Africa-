// Public Clerk publishable key read from Vite environment.
// Never place CLERK_SECRET_KEY in client-side code or VITE_* variables.
export const clerkPublishableKey = (
  (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined) || ''
).trim();

function decodeClerkFrontendDomain(key: string): string | null {
  const match = key.match(/^pk_(?:live|test)_([A-Za-z0-9+/=_-]+)$/);
  if (!match) return null;
  try {
    const normalized = match[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    const decoded = atob(padded).replace(/\$$/, '').trim().toLowerCase();
    return decoded || null;
  } catch {
    return null;
  }
}

function isClerkAllowedOnCurrentHost(key: string): boolean {
  if (!key) return false;
  // Development/test keys (pk_test_*) work on localhost and preview domains
  if (key.startsWith('pk_test_')) return true;
  // Production keys (pk_live_*) are strictly restricted by Clerk to their custom domain and subdomains
  if (key.startsWith('pk_live_') && typeof window !== 'undefined') {
    const fapiHost = decodeClerkFrontendDomain(key);
    if (!fapiHost) return false;
    const rootDomain = fapiHost.replace(/^clerk\./, '');
    const currentHost = window.location.hostname.toLowerCase();
    return currentHost === rootDomain || currentHost.endsWith(`.${rootDomain}`);
  }
  return false;
}

export const clerkExpectedDomain = clerkPublishableKey.startsWith('pk_live_')
  ? decodeClerkFrontendDomain(clerkPublishableKey)?.replace(/^clerk\./, '') || null
  : null;

export const isClerkDomainMismatch =
  clerkPublishableKey.startsWith('pk_live_') &&
  typeof window !== 'undefined' &&
  !isClerkAllowedOnCurrentHost(clerkPublishableKey);

export const isClerkConfigured = isClerkAllowedOnCurrentHost(clerkPublishableKey);

if (isClerkDomainMismatch && clerkExpectedDomain) {
  console.info(
    `[Clerk] Production key is restricted to "${clerkExpectedDomain}" (skipped on "${window.location.hostname}"). Use a pk_test_ key for preview/dev environments.`
  );
}
