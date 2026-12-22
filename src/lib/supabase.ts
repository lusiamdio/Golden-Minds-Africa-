import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

if (!isSupabaseConfigured) {
  console.warn(
    'Supabase environment variables (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY) are not configured. Set them in your environment.'
  );
}

// Avoid throwing at module load when env vars are unset; requests will cleanly fail if unconfigured
export const supabase = createClient(
  isSupabaseConfigured ? supabaseUrl : 'https://unconfigured.supabase.invalid',
  isSupabaseConfigured ? supabaseAnonKey : 'unconfigured-anon-key'
);

export interface NewsletterResult {
  success: boolean;
  message: string;
  error?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function subscribeToNewsletter(email: string): Promise<NewsletterResult> {
  const normalized = email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(normalized)) {
    return {
      success: false,
      message: 'Please enter a valid email address.',
      error: 'INVALID_EMAIL',
    };
  }

  if (!isSupabaseConfigured) {
    return {
      success: false,
      message: 'Newsletter service is currently unavailable. Please try again later.',
      error: 'NOT_CONFIGURED',
    };
  }

  try {
    const response = await fetch('/api/newsletter/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: normalized }),
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      return {
        success: false,
        message: data?.error || 'We could not complete your subscription right now. Please try again later.',
        error: 'SUBSCRIBE_FAILED',
      };
    }

    return {
      success: true,
      message: data?.message || 'Thank you for subscribing to the dispatch.',
    };
  } catch (err: any) {
    console.warn('Newsletter subscription exception:', err?.message || err);
    return {
      success: false,
      message: 'We could not complete your subscription right now. Please try again later.',
      error: 'NETWORK_ERROR',
    };
  }
}
