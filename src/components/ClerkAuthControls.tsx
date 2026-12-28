import React, { useEffect, useRef } from 'react';
import {
  Show,
  SignInButton,
  SignUpButton,
  UserButton,
  useAuth as useClerkAuth,
  useUser as useClerkUser,
} from '@clerk/react';
import { isClerkConfigured } from '../lib/clerkConfig';
import { useAuth } from '../contexts/AuthContext';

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

// Renders Clerk SignIn / SignUp modal buttons inside the sign-in card when Clerk is configured
export function ClerkSignInCardActions() {
  if (!isClerkConfigured) return null;

  return (
    <Show when="signed-out">
      <div className="w-full mt-3 space-y-2.5" data-testid="clerk_auth_controls">
        <div className="flex items-center gap-3 my-2">
          <div className="flex-1 h-px bg-white/15" />
          <span className="text-[11px] uppercase tracking-widest text-[#8e8e93] font-semibold">
            Clerk SSO
          </span>
          <div className="flex-1 h-px bg-white/15" />
        </div>
        <div className="flex gap-2.5">
          <SignInButton mode="modal">
            <button
              type="button"
              data-testid="clerk_signin_button"
              className="flex-1 min-h-[48px] py-2.5 px-4 rounded-[16px] bg-[#cca568] hover:brightness-110 text-[#08080a] text-sm font-bold transition-all cursor-pointer"
            >
              Sign in
            </button>
          </SignInButton>
          <SignUpButton mode="modal">
            <button
              type="button"
              data-testid="clerk_signup_button"
              className="flex-1 min-h-[48px] py-2.5 px-4 rounded-[16px] bg-[#1a1a1c] hover:bg-[#252528] text-white text-sm font-semibold transition-all cursor-pointer"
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
  const { isLoaded, isSignedIn, getToken } = useClerkAuth();
  const { user: clerkUser } = useClerkUser();
  const { applyExternalSession, clearExternalSession } = useAuth();
  const lastSyncedIdRef = useRef<string | null>(null);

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
        if (!res.ok || cancelled) return;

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
