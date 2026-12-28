// Public Clerk publishable key read from Vite environment.
// Never place CLERK_SECRET_KEY in client-side code or VITE_* variables.
export const clerkPublishableKey = (
  (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined) || ''
).trim();

export const isClerkConfigured = clerkPublishableKey.length > 0;
