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
    const { error } = await supabase
      .from('subscribers')
      .insert([{ email: normalized, subscribed_at: new Date().toISOString() }]);

    if (error) {
      if (error.code === '23505') {
        return {
          success: true,
          message: 'This email is already subscribed to our dispatch.',
        };
      }
      console.error('Newsletter subscription failed:', error.message);
      return {
        success: false,
        message: 'We could not complete your subscription right now. Please try again later.',
        error: error.message,
      };
    }

    return {
      success: true,
      message: 'Thank you for subscribing to the dispatch.',
    };
  } catch (err: any) {
    const errMsg = err?.message || 'Unexpected network error.';
    console.error('Newsletter subscription exception:', errMsg);
    return {
      success: false,
      message: 'We could not complete your subscription right now. Please try again later.',
      error: errMsg,
    };
  }
}
