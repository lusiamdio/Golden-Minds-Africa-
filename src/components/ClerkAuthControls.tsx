import React, { useEffect, useRef, useState } from 'react';
import {
  Show,
  SignInButton,
  SignUpButton,
  UserButton,
  useAuth as useClerkAuth,
  useUser as useClerkUser,
} from '@clerk/react';
import { ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import {
  clerkExpectedDomain,
  clerkPublishableKey,
  isClerkConfigured,
  isClerkDomainMismatch,
} from '../lib/clerkConfig';
import { useAuth } from '../contexts/AuthContext';

interface ClerkSignInCardActionsProps {
  variant?: 'dark' | 'light';
  onError?: (msg: string) => void;
}

// Renders Clerk's UserButton in the app header when signed in via Clerk
export function ClerkHeaderControl() {
  if (!isClerkConfigured) return null;

  return (
    <Show when="signed-in">
      <div className="flex items-center" data-testid="clerk_user_button">
        <UserButton />
      </div>
    </Show>
  );
}

// Renders Clerk Authentication buttons inside the Authentication panel so users can access the Fellowship Dashboard
export function ClerkSignInCardActions({
  variant = 'dark',
  onError,
}: ClerkSignInCardActionsProps) {
  const [showDomainNotice, setShowDomainNotice] = useState(false);

  // Hide only if no Clerk publishable key is configured at all
  if (!clerkPublishableKey) return null;

  const isLight = variant === 'light';
  const dividerClass = isLight ? 'bg-gray-200 dark:bg-gray-700' : 'bg-white/15';
  const labelClass = isLight ? 'text-gray-500 dark:text-gray-400' : 'text-[#8e8e93]';
  const secondaryBtnClass = isLight
    ? 'bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700'
    : 'bg-[#1a1a1c] hover:bg-[#252528] text-white border border-white/10';
  const noticeClass = isLight
    ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-200'
    : 'bg-[#cca568]/10 border-[#cca568]/30 text-[#e8d2a6]';

  // Production pk_live_ key running on a non-authorized host (e.g. AI Studio preview *.run.app):
  // Keep Clerk visible in the panel without triggering a fatal Clerk origin crash.
  if (isClerkDomainMismatch) {
    const domainLabel = clerkExpectedDomain || 'your production domain';
    const message = `Clerk production auth is locked to ${domainLabel}. Open the deployed site on ${domainLabel} to sign in with Clerk, or set a pk_test_ / sk_test_ key in Settings → Secrets to test Clerk in preview.`;
    return (
      <div className="w-full mt-3 space-y-2.5" data-testid="clerk_auth_controls">
        <div className="flex items-center gap-3 my-2">
          <div className={`flex-1 h-px ${dividerClass}`} />
          <span className={`text-[11px] uppercase tracking-widest font-semibold flex items-center gap-1.5 ${labelClass}`}>
            <ShieldCheck className="w-3.5 h-3.5 text-[#cca568]" />
            Clerk Authentication
          </span>
          <div className={`flex-1 h-px ${dividerClass}`} />
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            data-testid="clerk_signin_button"
            aria-label="Sign in with Clerk"
            onClick={() => {
              setShowDomainNotice(true);
              onError?.(message);
            }}
            className="flex-1 min-h-[48px] py-2.5 px-4 rounded-[16px] bg-[#cca568]/80 hover:bg-[#cca568] text-[#08080a] text-sm font-bold transition-all cursor-pointer"
          >
            Sign in with Clerk
          </button>
          <button
            type="button"
            data-testid="clerk_signup_button"
            aria-label="Create account with Clerk"
            onClick={() => {
              setShowDomainNotice(true);
              onError?.(message);
            }}
            className={`flex-1 min-h-[48px] py-2.5 px-4 rounded-[16px] text-sm font-semibold transition-all cursor-pointer ${secondaryBtnClass}`}
          >
            Create account
          </button>
        </div>
        {showDomainNotice && (
          <p className={`text-[11px] leading-relaxed rounded-xl border px-3 py-2 text-left ${noticeClass}`}>
            {message}
          </p>
        )}
      </div>
    );
  }

  if (!isClerkConfigured) return null;

  return (
    <Show when="signed-out">
      <div className="w-full mt-3 space-y-2.5" data-testid="clerk_auth_controls">
        <div className="flex items-center gap-3 my-2">
          <div className={`flex-1 h-px ${dividerClass}`} />
          <span className={`text-[11px] uppercase tracking-widest font-semibold flex items-center gap-1.5 ${labelClass}`}>
            <ShieldCheck className="w-3.5 h-3.5 text-[#cca568]" />
            Clerk Authentication
          </span>
          <div className={`flex-1 h-px ${dividerClass}`} />
        </div>
        <div className="flex gap-2.5">
          <SignInButton mode="modal">
            <button
              type="button"
              data-testid="clerk_signin_button"
              aria-label="Sign in with Clerk"
              className="flex-1 min-h-[48px] py-2.5 px-4 rounded-[16px] bg-[#cca568] hover:brightness-110 text-[#08080a] text-sm font-bold transition-all cursor-pointer"
            >
              Sign in with Clerk
            </button>
          </SignInButton>
          <SignUpButton mode="modal">
            <button
              type="button"
              data-testid="clerk_signup_button"
              aria-label="Create account with Clerk"
              className={`flex-1 min-h-[48px] py-2.5 px-4 rounded-[16px] text-sm font-semibold transition-all cursor-pointer ${secondaryBtnClass}`}
            >
              Create account
            </button>
          </SignUpButton>
        </div>
      </div>
    </Show>
  );
}

// Syncs an active Clerk session into AuthContext via server-verified /api/auth/clerk/profile
function ClerkSessionSyncInner() {
  const { isLoaded, isSignedIn, getToken, signOut } = useClerkAuth();
  const { user: clerkUser } = useClerkUser();
  const { applyExternalSession, clearExternalSession } = useAuth();
  const lastSyncedIdRef = useRef<string | null>(null);

  useEffect(() => {
    const handleClerkSignOut = () => {
      if (isSignedIn) {
        lastSyncedIdRef.current = null;
        void signOut();
      }
    };
    window.addEventListener('gma_clerk_signout', handleClerkSignOut);
    return () => {
      window.removeEventListener('gma_clerk_signout', handleClerkSignOut);
    };
  }, [isSignedIn, signOut]);

  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn || !clerkUser) {
      if (lastSyncedIdRef.current) {
        lastSyncedIdRef.current = null;
        clearExternalSession();
      }
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const token = await getToken();
        if (!token || cancelled) return;

        const res = await fetch('/api/auth/clerk/profile', {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          if (!cancelled) {
            const errData = await res.json().catch(() => ({}));
            toast.error(errData?.error || 'Could not complete Clerk sign-in with the fellowship platform.');
          }
          return;
        }

        const data = await res.json();
        if (!data?.profile?.id || cancelled) return;

        lastSyncedIdRef.current = data.profile.id;
        sessionStorage.setItem('gma_portal_active', 'true');
        applyExternalSession({
          accessToken: token,
          profile: {
            id: data.profile.id,
            email: data.profile.email || clerkUser.primaryEmailAddress?.emailAddress || '',
            fullName: data.profile.full_name || clerkUser.fullName || '',
            avatarUrl: data.profile.avatar_url || clerkUser.imageUrl || '',
            role: data.profile.role || 'fellow',
            participationScore: Number(data.profile.participation_score || 0),
            attendanceStreak: Number(data.profile.attendance_streak || 0),
          },
        });
      } catch (err) {
        console.warn('Could not sync Clerk session with platform profile:', err);
        if (!cancelled) {
          toast.error('Could not reach the fellowship server to finish Clerk sign-in.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, clerkUser?.id, getToken, applyExternalSession, clearExternalSession]);

  return null;
}

export function ClerkAuthBridge() {
  if (!isClerkConfigured) return null;
  return <ClerkSessionSyncInner />;
}
