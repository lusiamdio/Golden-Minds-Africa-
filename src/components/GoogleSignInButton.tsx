import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            ux_mode?: 'popup' | 'redirect';
            context?: 'signin' | 'signup' | 'use';
            auto_select?: boolean;
            use_fedcm_for_prompt?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              type?: 'standard' | 'icon';
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              logo_alignment?: 'left' | 'center';
              width?: number;
            }
          ) => void;
        };
      };
    };
  }
}

interface GoogleSignInButtonProps {
  returnTo?: string;
  theme?: 'outline' | 'filled_black';
  onError?: (message: string) => void;
  onSuccess?: () => void;
}

const GSI_SCRIPT_ID = 'google-identity-services-sdk';

function loadGsiScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve();
      return;
    }
    const existing = document.getElementById(GSI_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Google Sign-In failed to load.')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.id = GSI_SCRIPT_ID;
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Google Sign-In script could not be loaded.'));
    document.head.appendChild(script);
  });
}

export default function GoogleSignInButton({
  returnTo = '/',
  theme = 'outline',
  onError,
  onSuccess,
}: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onErrorRef = useRef(onError);
  const onSuccessRef = useRef(onSuccess);
  onErrorRef.current = onError;
  onSuccessRef.current = onSuccess;

  const [clientId, setClientId] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [fallbackMessage, setFallbackMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/google/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.configured && typeof data?.clientId === 'string' && data.clientId) {
          setClientId(data.clientId);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!clientId || !containerRef.current) return;
    let active = true;

    const handleCredential = async (response: { credential?: string }) => {
      const credential = response?.credential;
      if (!credential) {
        onErrorRef.current?.('Google sign-in was cancelled. Please try again.');
        return;
      }

      setIsVerifying(true);
      try {
        const res = await fetch('/api/auth/google/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ credential, returnTo }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.tokenHash) {
          onErrorRef.current?.(data?.error || 'Could not complete Google sign-in. Please try again.');
          return;
        }

        sessionStorage.setItem('gma_portal_active', 'true');
        if (returnTo === '/admin') {
          sessionStorage.setItem('intended_role', 'admin');
        }

        const { error } = await supabase.auth.verifyOtp({
          token_hash: data.tokenHash,
          type: 'magiclink',
        });
        if (error) {
          onErrorRef.current?.('Could not establish your session. Please try again.');
          return;
        }
        onSuccessRef.current?.();
      } catch {
        onErrorRef.current?.('Network error completing Google sign-in. Please try again.');
      } finally {
        if (active) setIsVerifying(false);
      }
    };

    loadGsiScript()
      .then(() => {
        if (!active || !containerRef.current || !window.google?.accounts?.id) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: handleCredential,
          ux_mode: 'popup',
          context: 'signin',
          auto_select: false,
          use_fedcm_for_prompt: false,
        });
        containerRef.current.innerHTML = '';
        const targetWidth = Math.min(360, Math.max(240, containerRef.current.offsetWidth || 320));
        window.google.accounts.id.renderButton(containerRef.current, {
          type: 'standard',
          theme,
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          logo_alignment: 'left',
          width: targetWidth,
        });
        setIsReady(true);
      })
      .catch(() => {
        if (!active) return;
        setFallbackMessage('Google Sign-In is temporarily unavailable. Please use email and password.');
      });

    return () => {
      active = false;
    };
  }, [clientId, returnTo, theme]);

  if (!clientId) return null;

  return (
    <div className="w-full mt-3" data-testid="google_signin_container">
      <div className="flex items-center gap-3 my-3">
        <div className="flex-1 h-px bg-white/15 dark:bg-white/10" />
        <span className="text-[11px] uppercase tracking-widest text-gray-400 font-semibold">or</span>
        <div className="flex-1 h-px bg-white/15 dark:bg-white/10" />
      </div>

      {isVerifying ? (
        <div className="w-full min-h-[48px] py-3 px-4 bg-white text-[#1f1f1f] text-[14px] font-semibold rounded-full flex items-center justify-center gap-2.5 shadow-md">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Signing in with Google...</span>
        </div>
      ) : fallbackMessage ? (
        <p className="text-xs text-center text-amber-400 py-2">{fallbackMessage}</p>
      ) : (
        <div className="w-full flex flex-col items-center">
          <div
            ref={containerRef}
            className="w-full flex justify-center min-h-[44px]"
            data-testid="google_signin_button"
          />
          {!isReady && (
            <div className="w-full min-h-[44px] flex items-center justify-center text-xs text-gray-400 gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Loading Google Sign-In...</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
