import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality } from '@google/genai';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import Stripe from 'stripe';
import helmet from 'helmet';
import { verifyToken as verifyClerkJwt } from '@clerk/express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);

// Trust a single reverse proxy hop (e.g. Cloud Run) rather than trusting arbitrary X-Forwarded-Host chains
app.set('trust proxy', 1);

// Allowlist frame ancestors (supports AI Studio preview iframe; override via FRAME_ANCESTORS env var for standalone production)
const envFrameAncestors = (process.env.FRAME_ANCESTORS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const frameAncestorsList =
  envFrameAncestors.length > 0
    ? envFrameAncestors
    : ["'self'", 'https://aistudio.google.com', 'https://*.google.com', 'https://*.googleusercontent.com', 'https://*.run.app'];

// Derive Clerk Frontend API origin(s) for CSP so custom production domains (e.g. pk_live_*) load cleanly
function getClerkFrontendOrigins(): string[] {
  const origins = new Set<string>(['https://clerk.goldenmindsafrica.co.za']);
  const isSafeHost = (host: string) =>
    /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i.test(host);

  const pubKey = (process.env.VITE_CLERK_PUBLISHABLE_KEY || process.env.CLERK_PUBLISHABLE_KEY || '').trim();
  const match = pubKey.match(/^pk_(?:live|test)_([A-Za-z0-9+/=_-]+)$/);
  if (match) {
    try {
      const normalized = match[1].replace(/-/g, '+').replace(/_/g, '/');
      const decoded = Buffer.from(normalized, 'base64').toString('utf8').replace(/\$$/, '').trim().toLowerCase();
      if (isSafeHost(decoded)) {
        origins.add(`https://${decoded}`);
      }
    } catch {}
  }

  const explicitApi = (process.env.CLERK_FRONTEND_API || '').trim();
  if (explicitApi) {
    try {
      const parsed = new URL(explicitApi.startsWith('http') ? explicitApi : `https://${explicitApi}`);
      if (parsed.protocol === 'https:' && isSafeHost(parsed.hostname)) {
        origins.add(`https://${parsed.hostname}`);
      }
    } catch {}
  }

  return Array.from(origins);
}
const clerkCustomOrigins = getClerkFrontendOrigins();

// Security headers with CSP tailored for Supabase, Clerk (default + custom domain), YouTube embeds, avatars, Google Fonts, and preview framing
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", 'https://accounts.google.com', 'https://*.clerk.accounts.dev', 'https://*.clerk.com', ...clerkCustomOrigins, 'https://challenges.cloudflare.com'],
        workerSrc: ["'self'", 'blob:'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://accounts.google.com', ...clerkCustomOrigins],
        fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://*.supabase.co', 'https://ui-avatars.com', 'https://images.unsplash.com', 'https://*.ytimg.com', 'https://i.ytimg.com', 'https://lh3.googleusercontent.com', 'https://img.clerk.com', ...clerkCustomOrigins],
        connectSrc: ["'self'", 'https://*.supabase.co', 'wss://*.supabase.co', 'https://api.stripe.com', 'https://api.deepseek.com', 'https://cdn.jsdelivr.net', 'https://accounts.google.com', 'https://oauth2.googleapis.com', 'https://*.clerk.accounts.dev', 'https://*.clerk.com', 'https://api.clerk.com', 'https://clerk-telemetry.com', ...clerkCustomOrigins, 'wss:', 'ws:'],
        frameSrc: ["'self'", 'https://www.youtube.com', 'https://www.youtube-nocookie.com', 'https://checkout.stripe.com', 'https://accounts.google.com', 'https://challenges.cloudflare.com', 'https://*.clerk.accounts.dev', 'https://*.clerk.com', ...clerkCustomOrigins],
        frameAncestors: frameAncestorsList,
        mediaSrc: ["'self'", 'blob:', 'data:'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
      },
    },
    // Disabled in favor of CSP frame-ancestors so preview iframes are not blocked by SAMEORIGIN
    frameguard: false,
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    hsts: process.env.NODE_ENV === 'production' ? { maxAge: 31536000, includeSubDomains: true } : false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);

const portArgIdx = process.argv.indexOf('--port');
const cliPort = portArgIdx !== -1 ? parseInt(process.argv[portArgIdx + 1], 10) : NaN;
const PORT = !isNaN(cliPort)
  ? cliPort
  : (process.env.NODE_ENV === 'production' ? parseInt(process.env.PORT || '3000', 10) : 3000);

const SUPABASE_URL_FOR_WEBHOOK = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_SERVICE_ROLE_KEY_FOR_WEBHOOK = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

function getStripeClient(): Stripe | null {
  const secretKey = (process.env.STRIPE_SECRET_KEY || '').trim();
  if (!secretKey) return null;
  return new Stripe(secretKey);
}

// Stripe Webhook MUST receive the raw unparsed JSON body before express.json()
app.post(
  '/api/payments/webhook',
  express.raw({ type: ['application/json', 'application/*+json'], limit: '2mb' }),
  async (req: Request, res: Response) => {
    const stripe = getStripeClient();
    const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
    const serviceKey = (SUPABASE_SERVICE_ROLE_KEY_FOR_WEBHOOK || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    const supabaseUrl = (SUPABASE_URL_FOR_WEBHOOK || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');

    if (!stripe || !webhookSecret || !serviceKey || !supabaseUrl) {
      return res.status(503).json({ error: 'Stripe webhook is not fully configured on the server.' });
    }

    const signature = req.headers['stripe-signature'];
    if (typeof signature !== 'string' || !signature) {
      return res.status(400).json({ error: 'Missing Stripe signature header.' });
    }

    if (!Buffer.isBuffer(req.body)) {
      return res.status(400).json({ error: 'Expected raw JSON payload for webhook verification.' });
    }

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
    } catch (err: any) {
      console.warn('Stripe webhook signature verification failed:', err?.message || err);
      return res.status(400).json({ error: 'Invalid webhook signature.' });
    }

    const adminHeaders = {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    };

    try {
      if (
        event.type === 'checkout.session.completed' ||
        event.type === 'checkout.session.async_payment_succeeded'
      ) {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.payment_status === 'paid' || event.type === 'checkout.session.async_payment_succeeded') {
          const paymentIntentId = typeof session.payment_intent === 'string'
            ? session.payment_intent
            : session.payment_intent?.id || null;

          const patchRes = await fetch(
            `${supabaseUrl}/rest/v1/payments?stripe_session_id=eq.${encodeURIComponent(session.id)}`,
            {
              method: 'PATCH',
              headers: adminHeaders,
              body: JSON.stringify({
                status: 'completed',
                stripe_payment_intent_id: paymentIntentId,
                completed_at: new Date().toISOString(),
              }),
            }
          );

          if (!patchRes.ok) {
            const errText = await patchRes.text();
            console.error('Failed to mark Stripe payment completed:', patchRes.status, errText);
            return res.status(500).json({ error: 'Database update failed.' });
          }
        }
      } else if (event.type === 'checkout.session.expired') {
        const session = event.data.object as Stripe.Checkout.Session;
        const patchRes = await fetch(
          `${supabaseUrl}/rest/v1/payments?stripe_session_id=eq.${encodeURIComponent(session.id)}&status=neq.completed`,
          {
            method: 'PATCH',
            headers: adminHeaders,
            body: JSON.stringify({ status: 'expired' }),
          }
        );

        if (!patchRes.ok) {
          console.error('Failed to mark Stripe payment expired:', patchRes.status);
          return res.status(500).json({ error: 'Database update failed.' });
        }
      } else if (event.type === 'checkout.session.async_payment_failed') {
        const session = event.data.object as Stripe.Checkout.Session;
        const patchRes = await fetch(
          `${supabaseUrl}/rest/v1/payments?stripe_session_id=eq.${encodeURIComponent(session.id)}&status=neq.completed`,
          {
            method: 'PATCH',
            headers: adminHeaders,
            body: JSON.stringify({ status: 'failed' }),
          }
        );

        if (!patchRes.ok) {
          console.error('Failed to mark Stripe payment failed:', patchRes.status);
          return res.status(500).json({ error: 'Database update failed.' });
        }
      }

      return res.json({ received: true });
    } catch (err) {
      console.error('Stripe webhook processing error:', err);
      return res.status(500).json({ error: 'Webhook processing failed.' });
    }
  }
);

// Verify Svix / Standard Webhooks HMAC-SHA256 signature for Clerk webhook deliveries
function verifyClerkWebhookSignature(
  rawBody: Buffer,
  headers: Request['headers'],
  signingSecret: string
): { valid: boolean; error?: string } {
  const getHeader = (name: string) => {
    const value = headers[name];
    return typeof value === 'string' ? value.trim() : '';
  };

  const msgId = getHeader('svix-id') || getHeader('webhook-id');
  const msgTimestamp = getHeader('svix-timestamp') || getHeader('webhook-timestamp');
  const msgSignature = getHeader('svix-signature') || getHeader('webhook-signature');

  if (!msgId || !msgTimestamp || !msgSignature) {
    return { valid: false, error: 'Missing webhook signature headers.' };
  }

  if (!/^\d+$/.test(msgTimestamp)) {
    return { valid: false, error: 'Invalid webhook timestamp.' };
  }

  const tsSeconds = Number(msgTimestamp);
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(tsSeconds) || Math.abs(nowSeconds - tsSeconds) > 300) {
    return { valid: false, error: 'Webhook timestamp outside tolerance window.' };
  }

  const secretBase64 = signingSecret.startsWith('whsec_')
    ? signingSecret.slice('whsec_'.length)
    : signingSecret;

  let secretKey: Buffer;
  try {
    secretKey = Buffer.from(secretBase64, 'base64');
  } catch {
    return { valid: false, error: 'Invalid webhook signing secret format.' };
  }
  if (secretKey.length === 0) {
    return { valid: false, error: 'Invalid webhook signing secret format.' };
  }

  const signedContent = `${msgId}.${msgTimestamp}.${rawBody.toString('utf8')}`;
  const expectedSig = crypto
    .createHmac('sha256', secretKey)
    .update(signedContent)
    .digest();

  const signatureParts = msgSignature.split(/\s+/).filter(Boolean);
  for (const part of signatureParts) {
    const [version, candidateB64] = part.split(',', 2);
    if (version !== 'v1' || !candidateB64) continue;
    try {
      const candidateSig = Buffer.from(candidateB64, 'base64');
      if (
        candidateSig.length === expectedSig.length &&
        crypto.timingSafeEqual(candidateSig, expectedSig)
      ) {
        return { valid: true };
      }
    } catch {}
  }

  return { valid: false, error: 'Invalid webhook signature.' };
}

function isSafeHttpsUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

// Clerk Webhook (https://www.goldenmindsafrica.co.za/webhook) MUST receive raw unparsed JSON body before express.json()
app.post(
  ['/webhook', '/api/webhooks/clerk'],
  express.raw({ type: ['application/json', 'application/*+json'], limit: '1mb' }),
  async (req: Request, res: Response) => {
    const signingSecret = (
      process.env.CLERK_WEBHOOK_SIGNING_SECRET ||
      process.env.CLERK_WEBHOOK_SECRET ||
      ''
    ).trim();

    if (!signingSecret) {
      return res.status(503).json({ error: 'Clerk webhook signing secret is not configured.' });
    }

    if (!Buffer.isBuffer(req.body)) {
      return res.status(400).json({ error: 'Expected raw JSON payload for webhook verification.' });
    }

    const verification = verifyClerkWebhookSignature(req.body, req.headers, signingSecret);
    if (!verification.valid) {
      return res.status(400).json({ error: verification.error || 'Invalid webhook signature.' });
    }

    let event: any;
    try {
      event = JSON.parse(req.body.toString('utf8'));
    } catch {
      return res.status(400).json({ error: 'Invalid JSON webhook payload.' });
    }

    const eventType = typeof event?.type === 'string' ? event.type : '';
    const data = event?.data && typeof event.data === 'object' ? event.data : null;
    if (!eventType || !data) {
      return res.status(400).json({ error: 'Malformed webhook event.' });
    }

    const serviceKey = (SUPABASE_SERVICE_ROLE_KEY_FOR_WEBHOOK || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    const supabaseUrl = (SUPABASE_URL_FOR_WEBHOOK || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');

    try {
      if (eventType === 'user.created' || eventType === 'user.updated') {
        const primaryEmailId = data.primary_email_address_id;
        const emailEntry = Array.isArray(data.email_addresses)
          ? data.email_addresses.find((e: any) => e?.id === primaryEmailId) || data.email_addresses[0]
          : null;
        const email = typeof emailEntry?.email_address === 'string'
          ? emailEntry.email_address.trim().toLowerCase()
          : '';
        const externalId = typeof data.external_id === 'string' ? data.external_id.trim() : '';
        const fullName = [data.first_name, data.last_name]
          .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
          .join(' ')
          .trim()
          .slice(0, 200);
        const avatarUrl = isSafeHttpsUrl(data.image_url);

        if (serviceKey && supabaseUrl) {
          const adminHeaders = {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            'Content-Type': 'application/json',
          };

          let targetSupabaseId = '';
          if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(externalId)) {
            const pRes = await fetch(
              `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(externalId)}&select=id&limit=1`,
              { headers: adminHeaders }
            );
            if (pRes.ok) {
              const rows: any = await pRes.json().catch(() => []);
              if (Array.isArray(rows) && rows[0]?.id) {
                targetSupabaseId = String(rows[0].id);
              }
            }
          }

          if (!targetSupabaseId && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            const linkRes = await fetch(`${supabaseUrl}/auth/v1/admin/generate_link`, {
              method: 'POST',
              headers: adminHeaders,
              body: JSON.stringify({
                type: 'magiclink',
                email,
                data: {
                  ...(fullName ? { full_name: fullName } : {}),
                  ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
                },
              }),
            });
            if (linkRes.ok) {
              const linkData: any = await linkRes.json().catch(() => null);
              const candidateId = typeof linkData?.id === 'string'
                ? linkData.id
                : typeof linkData?.user?.id === 'string'
                ? linkData.user.id
                : '';
              if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(candidateId)) {
                targetSupabaseId = candidateId;
              }
            }
          }

          // Never overwrite role/scores from webhook payloads — only sync safe profile display fields
          if (targetSupabaseId && (fullName || avatarUrl)) {
            const patchBody: Record<string, string> = {};
            if (fullName) patchBody.full_name = fullName;
            if (avatarUrl) patchBody.avatar_url = avatarUrl;
            const patchRes = await fetch(
              `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(targetSupabaseId)}`,
              {
                method: 'PATCH',
                headers: { ...adminHeaders, Prefer: 'return=minimal' },
                body: JSON.stringify(patchBody),
              }
            );
            if (!patchRes.ok) {
              console.error(`Clerk webhook (${eventType}) profile sync returned HTTP ${patchRes.status}`);
              return res.status(500).json({ error: 'Profile sync failed.' });
            }
          }
        }

        return res.json({ received: true, handled: true, type: eventType });
      }

      if (eventType === 'user.deleted') {
        // Acknowledge deletion without destructively wiping fellowship records/history
        return res.json({ received: true, handled: true, type: eventType });
      }

      return res.json({ received: true, handled: false, type: eventType });
    } catch (err) {
      console.error(`Clerk webhook (${eventType}) processing error:`, err);
      return res.status(500).json({ error: 'Webhook processing failed.' });
    }
  }
);

// Strict JSON / form body limit to prevent oversized payload abuse
app.use(express.json({ limit: '256kb' }));
app.use(express.urlencoded({ extended: true, limit: '256kb' }));

export const PRIMARY_MODEL = 'gemini-2.5-flash';
export const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim().toLowerCase())
  .filter(Boolean);

interface VerifiedAuthUser {
  id: string;
  email?: string;
  token: string;
}

interface AuthedRequest extends Request {
  authUser?: VerifiedAuthUser;
}

function getAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapRequestedModel(model?: string): string {
  if (!model) return PRIMARY_MODEL;
  if (
    model === 'gemini-3.8-flash' ||
    model === 'gemini-3-flash-preview' ||
    model === 'gemini-3.1-flash-preview' ||
    model === 'gemini-3.5-flash' ||
    model === 'gemini-flash-latest'
  ) {
    return PRIMARY_MODEL;
  }
  if (model === 'gemini-3.1-pro-preview' || model === 'gemini-pro') {
    return PRIMARY_MODEL;
  }
  if (model === 'gemini-3.1-flash-lite-preview') {
    return FALLBACK_MODEL;
  }
  return model;
}

function parseGeminiError(err: any): { status: number; message: string; isAuthOrBilling: boolean } {
  const rawMsg = err?.message || String(err);
  let status = typeof err?.status === 'number' ? err.status : 500;
  let message = rawMsg;

  try {
    const parsed = JSON.parse(rawMsg);
    if (parsed?.error) {
      status = parsed.error.code || status;
      message = parsed.error.message || message;
    }
  } catch {
    const jsonMatch = rawMsg.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed?.error) {
          status = parsed.error.code || status;
          message = parsed.error.message || message;
        }
      } catch {}
    }
  }

  const isAuthOrBilling =
    status === 401 ||
    status === 403 ||
    /PERMISSION_DENIED|CONSUMER_SUSPENDED|API_KEY_INVALID|ACCESS_DENIED/i.test(rawMsg);

  if (isAuthOrBilling && /CONSUMER_SUSPENDED|has been suspended/i.test(rawMsg)) {
    message = 'Gemini API permission denied: the Google Cloud project attached to GEMINI_API_KEY has been suspended. Please update GEMINI_API_KEY in Settings > Secrets.';
  } else if (isAuthOrBilling && /ACCESS_DENIED|Permission denied on the service/i.test(rawMsg)) {
    message = 'Gemini API permission denied: please verify GEMINI_API_KEY and that the Generative Language API is enabled in Settings > Secrets.';
  }

  return { status: status >= 400 && status < 600 ? status : 500, message, isAuthOrBilling };
}

async function resolveOrCreateSupabaseProfileForClerk(clerkSub: string, secretKey: string): Promise<{ id: string; email?: string; profile?: any } | null> {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !clerkSub) return null;
  try {
    // Fetch verified Clerk user metadata strictly from Clerk Backend API
    const clerkRes = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(clerkSub)}`, {
      headers: { Authorization: `Bearer ${secretKey}` },
    });
    if (!clerkRes.ok) return null;
    const clerkUser: any = await clerkRes.json();
    const primaryEmailId = clerkUser?.primary_email_address_id;
    const emailObj = Array.isArray(clerkUser?.email_addresses)
      ? clerkUser.email_addresses.find((e: any) => e?.id === primaryEmailId) || clerkUser.email_addresses[0]
      : null;
    const email = typeof emailObj?.email_address === 'string' ? emailObj.email_address.trim().toLowerCase() : '';
    const externalId = typeof clerkUser?.external_id === 'string' ? clerkUser.external_id.trim() : '';
    const fullName = [clerkUser?.first_name, clerkUser?.last_name].filter(Boolean).join(' ').trim();
    const avatarUrl = typeof clerkUser?.image_url === 'string' ? clerkUser.image_url.trim() : '';

    // 1. Prefer stable Supabase UUID preserved in Clerk external_id
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(externalId)) {
      const pRes = await fetch(
        `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(externalId)}&select=id,full_name,avatar_url,role,participation_score,attendance_streak&limit=1`,
        { headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` } }
      );
      if (pRes.ok) {
        const rows: any = await pRes.json();
        if (Array.isArray(rows) && rows[0]?.id) {
          return { id: String(rows[0].id), email, profile: { ...rows[0], email } };
        }
      }
    }

    // 2. Match existing Supabase Auth user by verified email (preserves roles & history)
    if (email) {
      const linkRes = await fetch(`${SUPABASE_URL}/auth/v1/admin/generate_link`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: 'magiclink',
          email,
          data: {
            ...(fullName ? { full_name: fullName } : {}),
            ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
          },
        }),
      });
      if (linkRes.ok) {
        const linkData: any = await linkRes.json();
        const supaId = typeof linkData?.id === 'string' ? linkData.id : typeof linkData?.user?.id === 'string' ? linkData.user.id : '';
        if (supaId) {
          const pRes = await fetch(
            `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(supaId)}&select=id,full_name,avatar_url,role,participation_score,attendance_streak&limit=1`,
            { headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` } }
          );
          const rows: any = pRes.ok ? await pRes.json().catch(() => []) : [];
          const profile = Array.isArray(rows) && rows[0]?.id
            ? { ...rows[0], email }
            : { id: supaId, full_name: fullName, avatar_url: avatarUrl, role: 'fellow', participation_score: 0, attendance_streak: 0, email };
          return { id: supaId, email, profile };
        }
      }
    }
    return null;
  } catch (err) {
    console.warn('Clerk-to-Supabase profile resolution error:', err);
    return null;
  }
}

async function verifyClerkTokenIfConfigured(token: string): Promise<VerifiedAuthUser | null> {
  const clerkSecret = (process.env.CLERK_SECRET_KEY || '').trim();
  if (!clerkSecret || !token) return null;
  try {
    const claims: any = await verifyClerkJwt(token, { secretKey: clerkSecret });
    if (!claims?.sub) return null;
    const resolved = await resolveOrCreateSupabaseProfileForClerk(String(claims.sub), clerkSecret);
    if (!resolved) return null;
    return { id: resolved.id, email: resolved.email, token };
  } catch {
    return null;
  }
}

// Verify Supabase JWT (or Clerk session token when CLERK_SECRET_KEY is configured)
async function verifySupabaseToken(token: string): Promise<{ user: VerifiedAuthUser | null; status: number; error?: string }> {
  if (!token) {
    return { user: null, status: 401, error: 'Authentication required. Please sign in.' };
  }

  // Try Clerk verification first when CLERK_SECRET_KEY is configured
  const clerkUser = await verifyClerkTokenIfConfigured(token);
  if (clerkUser) {
    return { user: clerkUser, status: 200 };
  }

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return {
      user: null,
      status: 503,
      error: 'Server authentication is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY (or CLERK_SECRET_KEY).',
    };
  }

  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      return { user: null, status: 401, error: 'Invalid or expired session token.' };
    }

    const userData: any = await response.json();
    if (!userData?.id) {
      return { user: null, status: 401, error: 'Invalid session payload.' };
    }

    return {
      user: {
        id: String(userData.id),
        email: typeof userData.email === 'string' ? userData.email : undefined,
        token,
      },
      status: 200,
    };
  } catch (err) {
    console.warn('Supabase JWT verification failed:', err);
    return { user: null, status: 503, error: 'Unable to verify session right now.' };
  }
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : '';

  const result = await verifySupabaseToken(token);
  if (!result.user) {
    return res.status(result.status).json({ error: result.error });
  }

  req.authUser = result.user;
  return next();
}

// Per-user sliding-window rate limiter
function createUserRateLimiter(windowMs: number, maxRequests: number) {
  const buckets = new Map<string, number[]>();

  // Periodically prune stale entries
  const interval = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of buckets.entries()) {
      const fresh = timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) buckets.delete(key);
      else buckets.set(key, fresh);
    }
  }, Math.max(windowMs, 60_000));
  interval.unref();

  return {
    check(userId: string): { allowed: boolean; retryAfterSec: number } {
      const now = Date.now();
      const cutoff = now - windowMs;
      const history = (buckets.get(userId) || []).filter((t) => t > cutoff);

      if (history.length >= maxRequests) {
        const oldest = history[0] || now;
        const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
        buckets.set(userId, history);
        return { allowed: false, retryAfterSec };
      }

      history.push(now);
      buckets.set(userId, history);
      return { allowed: true, retryAfterSec: 0 };
    },
    middleware(req: AuthedRequest, res: Response, next: NextFunction) {
      const userId = req.authUser?.id || req.ip || 'unknown';
      const { allowed, retryAfterSec } = this.check(userId);
      if (!allowed) {
        res.setHeader('Retry-After', String(retryAfterSec));
        return res.status(429).json({
          error: `Rate limit exceeded. Please wait ${retryAfterSec} seconds before retrying.`,
        });
      }
      return next();
    },
  };
}

const generateLimiter = createUserRateLimiter(60_000, 20);
const streamLimiter = createUserRateLimiter(60_000, 10);
const liveLimiter = createUserRateLimiter(60_000, 5);
const attendanceLimiter = createUserRateLimiter(60_000, 10);
const paymentLimiter = createUserRateLimiter(60_000, 10);
const researchLimiter = createUserRateLimiter(60_000, 12);
const verifyLimiter = createUserRateLimiter(60_000, 20);
const quizLimiter = createUserRateLimiter(60_000, 30);
const newsletterLimiter = createUserRateLimiter(60_000, 6);

// Server-only quiz answer key (never shipped in client bundle)
let QUIZ_ANSWER_KEYS: Record<string, number[]> = {};
try {
  const keyPath = path.resolve(__dirname, 'server', 'quizAnswers.json');
  if (fs.existsSync(keyPath)) {
    QUIZ_ANSWER_KEYS = JSON.parse(fs.readFileSync(keyPath, 'utf-8'));
  }
} catch (err) {
  console.warn('Could not load server quiz answer keys:', err);
}

const CERTIFICATE_AWARD_ROLES = new Set(['admin', 'secretary_general', 'program_director']);

async function getServerUserRole(userId: string): Promise<string | null> {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !userId) return null;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=role&limit=1`,
      {
        headers: {
          apikey: SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        },
      }
    );
    if (!res.ok) return null;
    const rows: any = await res.json();
    return Array.isArray(rows) && rows[0]?.role ? String(rows[0].role) : null;
  } catch {
    return null;
  }
}

async function writeServerAuditLog(actorId: string, adminName: string, action: string, target: string, category: string) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/audit_logs`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        actor_id: actorId,
        admin_name: adminName,
        action,
        target,
        category,
      }),
    });
  } catch (err) {
    console.warn('Server audit log write failed:', err);
  }
}

function getConfiguredAppOrigin(): string | null {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (!configured) return null;
  try {
    const parsed = new URL(configured);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return `${parsed.protocol}//${parsed.host}`.toLowerCase();
    }
  } catch {}
  return null;
}

function isAllowedOrigin(originHeader: string | undefined, hostHeader: string | undefined): boolean {
  if (!originHeader) return false;
  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(originHeader);
  } catch {
    return false;
  }

  const normalizedOrigin = `${parsedOrigin.protocol}//${parsedOrigin.host}`.toLowerCase();
  if (ALLOWED_ORIGINS.includes(normalizedOrigin)) {
    return true;
  }

  const appOrigin = getConfiguredAppOrigin();
  if (appOrigin && normalizedOrigin === appOrigin) {
    return true;
  }

  // Strictly match direct server Host header (never caller-supplied X-Forwarded-Host)
  if (hostHeader && parsedOrigin.host.toLowerCase() === hostHeader.toLowerCase()) {
    return true;
  }

  return false;
}

// Haversine distance in meters between two WGS84 coordinates
function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function resolveAppBaseUrl(req: Request): string {
  const configured = getConfiguredAppOrigin();
  if (configured) return configured;

  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  if (originHeader && isAllowedOrigin(originHeader, req.headers.host)) {
    try {
      const parsed = new URL(originHeader);
      return `${parsed.protocol}//${parsed.host}`;
    } catch {}
  }

  const host = req.headers.host || `localhost:${PORT}`;
  const proto = req.protocol === 'https' || req.protocol === 'http' ? req.protocol : 'https';
  return `${proto}://${host}`;
}

const googleAuthLimiter = createUserRateLimiter(60_000, 15);

function getGoogleOAuthConfig() {
  const clientId = (process.env.GOOGLE_CLIENT_ID || process.env.google_client_id || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || process.env.google_client_secret || '').trim();
  const serviceKey = (SUPABASE_SERVICE_ROLE_KEY_FOR_WEBHOOK || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const supabaseUrl = (SUPABASE_URL_FOR_WEBHOOK || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  return {
    clientId,
    clientSecret,
    serviceKey,
    supabaseUrl,
    configured: Boolean(clientId && clientSecret && supabaseUrl && serviceKey),
  };
}

// Health check endpoint (minimal metadata only)
app.get('/api/health', (_req, res) => {
  const googleCfg = getGoogleOAuthConfig();
  const clerkConfigured = Boolean(
    (process.env.CLERK_SECRET_KEY || '').trim() &&
    (process.env.VITE_CLERK_PUBLISHABLE_KEY || process.env.CLERK_PUBLISHABLE_KEY || '').trim()
  );
  const clerkWebhookConfigured = Boolean(
    (process.env.CLERK_WEBHOOK_SIGNING_SECRET || process.env.CLERK_WEBHOOK_SECRET || '').trim()
  );
  res.json({
    status: 'ok',
    authConfigured: Boolean(SUPABASE_URL && SUPABASE_ANON_KEY) || clerkConfigured,
    clerkConfigured,
    clerkWebhookConfigured,
    googleOAuthConfigured: googleCfg.configured,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    deepseekConfigured: Boolean((process.env.DEEPSEEK_API_KEY || '').trim()),
    stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
  });
});

// Returns the authenticated Clerk user's matched Supabase profile (never elevates roles)
app.get('/api/auth/clerk/profile', async (req: Request, res: Response) => {
  const clerkSecret = (process.env.CLERK_SECRET_KEY || '').trim();
  if (!clerkSecret) {
    return res.status(503).json({ error: 'Clerk authentication is not configured on the server.' });
  }
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : '';
  if (!token) {
    return res.status(401).json({ error: 'Missing session token.' });
  }
  try {
    const claims: any = await verifyClerkJwt(token, { secretKey: clerkSecret });
    if (!claims?.sub) {
      return res.status(401).json({ error: 'Invalid session token.' });
    }
    const resolved = await resolveOrCreateSupabaseProfileForClerk(String(claims.sub), clerkSecret);
    if (!resolved?.profile) {
      return res.status(502).json({ error: 'Unable to load platform profile.' });
    }
    return res.json({ profile: resolved.profile });
  } catch {
    return res.status(401).json({ error: 'Invalid or expired Clerk session token.' });
  }
});

interface PendingOAuthState {
  codeVerifier: string;
  nonce: string;
  returnTo: string;
  mode: 'redirect' | 'popup';
  expiresAt: number;
}

const pendingGoogleStates = new Map<string, PendingOAuthState>();
const googleStatePruneInterval = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of pendingGoogleStates.entries()) {
    if (entry.expiresAt <= now) {
      pendingGoogleStates.delete(key);
    }
  }
}, 60_000);
googleStatePruneInterval.unref();

function sanitizeReturnPath(raw: unknown): string {
  if (typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return '/';
  }
  return trimmed.slice(0, 200);
}

function escapeJsonForInlineScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function renderOAuthErrorRedirect(res: Response, message: string, returnTo: string, mode: 'redirect' | 'popup') {
  if (mode === 'popup') {
    const payload = escapeJsonForInlineScript({ type: 'gma_google_oauth_error', error: message });
    return res
      .status(400)
      .type('html')
      .send(`<!doctype html><html><head><title>Sign-in Error</title></head><body style="background:#08080a;color:#f3f4f6;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center;"><div><h2 style="color:#cca568;">Google Sign-In Could Not Complete</h2><p id="msg" style="color:#a1a1aa;"></p><button onclick="window.close()" style="margin-top:16px;padding:10px 20px;border:none;border-radius:10px;background:#cca568;color:#08080a;font-weight:700;cursor:pointer;">Close Window</button></div><script>const p=${payload};document.getElementById('msg').textContent=p.error;try{if(window.opener&&window.opener.location.origin===window.location.origin){window.opener.postMessage(p,window.location.origin);setTimeout(()=>window.close(),1200);}else if(window.opener){window.opener.postMessage(p,window.location.origin);}}catch(e){}</script></body></html>`);
  }
  const hash = new URLSearchParams({ google_auth_error: message, return_to: returnTo });
  return res.redirect(`${returnTo}#${hash.toString()}`);
}

app.get('/api/auth/google/status', (req: Request, res: Response) => {
  const cfg = getGoogleOAuthConfig();
  const baseUrl = resolveAppBaseUrl(req).replace(/\/+$/, '');
  return res.json({
    configured: cfg.configured,
    clientId: cfg.configured ? cfg.clientId : null,
    redirectUri: `${baseUrl}/api/auth/google/callback`,
  });
});

// Direct Google Identity Services ID-token verification endpoint.
// Runs entirely over fetch() so preview iframes never hit top-level proxy redirects.
app.post(
  '/api/auth/google/token',
  (req, res, next) => googleAuthLimiter.middleware(req, res, next),
  async (req: Request, res: Response) => {
    const cfg = getGoogleOAuthConfig();
    if (!cfg.configured) {
      return res.status(503).json({ error: 'Google sign-in is not configured on the server.' });
    }

    const credential = typeof req.body?.credential === 'string' ? req.body.credential.trim() : '';
    const returnTo = sanitizeReturnPath(req.body?.returnTo);
    if (!credential || credential.length > 4096) {
      return res.status(400).json({ error: 'Missing or invalid Google sign-in token.' });
    }

    try {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
      );
      const claims: any = await verifyRes.json().catch(() => null);
      const validIssuer = claims?.iss === 'https://accounts.google.com' || claims?.iss === 'accounts.google.com';
      const emailVerified = claims?.email_verified === true || claims?.email_verified === 'true';
      const verifiedEmail = typeof claims?.email === 'string' ? claims.email.trim().toLowerCase() : '';
      const expSec = Number(claims?.exp || 0);
      const notExpired = expSec > Math.floor(Date.now() / 1000);

      if (!verifyRes.ok || claims?.aud !== cfg.clientId || !validIssuer || !emailVerified || !verifiedEmail || !notExpired) {
        console.warn('Google ID token verification failed on /api/auth/google/token.');
        return res.status(401).json({ error: 'Google account verification failed. Please try again.' });
      }

      const fullName = typeof claims?.name === 'string' ? claims.name.trim().slice(0, 120) : '';
      const picture = typeof claims?.picture === 'string' && claims.picture.startsWith('https://')
        ? claims.picture.trim()
        : '';

      const linkRes = await fetch(`${cfg.supabaseUrl}/auth/v1/admin/generate_link`, {
        method: 'POST',
        headers: {
          apikey: cfg.serviceKey,
          Authorization: `Bearer ${cfg.serviceKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: 'magiclink',
          email: verifiedEmail,
          data: {
            ...(fullName ? { full_name: fullName } : {}),
            ...(picture ? { avatar_url: picture } : {}),
          },
        }),
      });

      const linkData: any = await linkRes.json().catch(() => null);
      const tokenHash =
        (typeof linkData?.hashed_token === 'string' && linkData.hashed_token) ||
        (typeof linkData?.properties?.hashed_token === 'string' && linkData.properties.hashed_token) ||
        '';

      if (!linkRes.ok || !tokenHash) {
        console.warn('Supabase session link creation failed:', linkRes.status, linkData?.msg || linkData?.error);
        return res.status(502).json({ error: 'Unable to complete platform session sign-in.' });
      }

      return res.json({
        tokenHash,
        verifyType: 'magiclink',
        returnTo,
      });
    } catch (err: any) {
      console.warn('Google token auth error:', err?.message || err);
      return res.status(500).json({ error: 'Authentication failed. Please try again.' });
    }
  }
);

app.get(
  '/api/auth/google/start',
  (req, res, next) => googleAuthLimiter.middleware(req, res, next),
  (req: Request, res: Response) => {
    const cfg = getGoogleOAuthConfig();
    const returnTo = sanitizeReturnPath(req.query.returnTo);
    const mode: 'redirect' | 'popup' = req.query.mode === 'popup' ? 'popup' : 'redirect';

    if (!cfg.configured) {
      return renderOAuthErrorRedirect(res, 'Google sign-in is not fully configured on the server yet.', returnTo, mode);
    }

    if (pendingGoogleStates.size > 500) {
      const oldestKey = pendingGoogleStates.keys().next().value;
      if (oldestKey) pendingGoogleStates.delete(oldestKey);
    }

    const state = crypto.randomBytes(24).toString('base64url');
    const nonce = crypto.randomBytes(16).toString('base64url');
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');

    pendingGoogleStates.set(state, {
      codeVerifier,
      nonce,
      returnTo,
      mode,
      expiresAt: Date.now() + 10 * 60_000,
    });

    const baseUrl = resolveAppBaseUrl(req).replace(/\/+$/, '');
    const redirectUri = `${baseUrl}/api/auth/google/callback`;

    const authParams = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      nonce,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });

    return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${authParams.toString()}`);
  }
);

app.get(
  '/api/auth/google/callback',
  (req, res, next) => googleAuthLimiter.middleware(req, res, next),
  async (req: Request, res: Response) => {
    const rawState = typeof req.query.state === 'string' ? req.query.state : '';
    const pending = rawState ? pendingGoogleStates.get(rawState) : undefined;
    if (rawState) {
      pendingGoogleStates.delete(rawState);
    }

    const returnTo = pending?.returnTo || '/';
    const mode = pending?.mode || 'redirect';

    if (!pending || pending.expiresAt < Date.now()) {
      return renderOAuthErrorRedirect(res, 'Sign-in session expired. Please try again.', returnTo, mode);
    }

    if (typeof req.query.error === 'string' && req.query.error) {
      return renderOAuthErrorRedirect(res, 'Google sign-in was cancelled or declined.', returnTo, mode);
    }

    const code = typeof req.query.code === 'string' ? req.query.code.trim() : '';
    if (!code) {
      return renderOAuthErrorRedirect(res, 'Missing authorization code from Google.', returnTo, mode);
    }

    const cfg = getGoogleOAuthConfig();
    if (!cfg.configured) {
      return renderOAuthErrorRedirect(res, 'Google sign-in is not configured on the server.', returnTo, mode);
    }

    try {
      const baseUrl = resolveAppBaseUrl(req).replace(/\/+$/, '');
      const redirectUri = `${baseUrl}/api/auth/google/callback`;

      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
          code_verifier: pending.codeVerifier,
        }).toString(),
      });

      const tokenData: any = await tokenRes.json().catch(() => null);
      if (!tokenRes.ok || !tokenData?.id_token) {
        console.warn('Google token exchange failed:', tokenData?.error || tokenRes.status);
        return renderOAuthErrorRedirect(res, 'Unable to verify Google sign-in token. Please try again.', returnTo, mode);
      }

      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(tokenData.id_token)}`
      );
      const claims: any = await verifyRes.json().catch(() => null);
      const validIssuer = claims?.iss === 'https://accounts.google.com' || claims?.iss === 'accounts.google.com';
      const emailVerified = claims?.email_verified === true || claims?.email_verified === 'true';
      const verifiedEmail = typeof claims?.email === 'string' ? claims.email.trim().toLowerCase() : '';
      const nonceValid = !claims?.nonce || claims.nonce === pending.nonce;

      if (!verifyRes.ok || claims?.aud !== cfg.clientId || !validIssuer || !emailVerified || !verifiedEmail || !nonceValid) {
        console.warn('Google ID token claim verification failed.');
        return renderOAuthErrorRedirect(res, 'Google account verification failed.', returnTo, mode);
      }

      const fullName = typeof claims?.name === 'string' ? claims.name.trim().slice(0, 120) : '';
      const picture = typeof claims?.picture === 'string' && claims.picture.startsWith('https://')
        ? claims.picture.trim()
        : '';

      // Create or look up the verified user in Supabase Auth without touching existing roles
      const linkRes = await fetch(`${cfg.supabaseUrl}/auth/v1/admin/generate_link`, {
        method: 'POST',
        headers: {
          apikey: cfg.serviceKey,
          Authorization: `Bearer ${cfg.serviceKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: 'magiclink',
          email: verifiedEmail,
          data: {
            ...(fullName ? { full_name: fullName } : {}),
            ...(picture ? { avatar_url: picture } : {}),
          },
        }),
      });

      const linkData: any = await linkRes.json().catch(() => null);
      const tokenHash =
        (typeof linkData?.hashed_token === 'string' && linkData.hashed_token) ||
        (typeof linkData?.properties?.hashed_token === 'string' && linkData.properties.hashed_token) ||
        '';

      if (!linkRes.ok || !tokenHash) {
        console.warn('Supabase session link creation failed:', linkRes.status, linkData?.msg || linkData?.error);
        return renderOAuthErrorRedirect(res, 'Unable to complete platform session sign-in.', returnTo, mode);
      }

      if (mode === 'popup') {
        const payload = escapeJsonForInlineScript({
          type: 'gma_google_oauth',
          tokenHash,
          verifyType: 'magiclink',
          returnTo,
        });
        return res
          .status(200)
          .type('html')
          .send(`<!doctype html><html><head><title>Signed In</title></head><body style="background:#08080a;color:#f3f4f6;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center;"><div><h2 style="color:#cca568;">Signed in with Google</h2><p style="color:#a1a1aa;">Returning to Golden Minds Africa...</p></div><script>const p=${payload};try{if(window.opener){window.opener.postMessage(p,window.location.origin);setTimeout(()=>window.close(),300);}else{const h=new URLSearchParams({google_token_hash:p.tokenHash,google_type:p.verifyType,return_to:p.returnTo});window.location.replace(p.returnTo+'#'+h.toString());}}catch(e){const h=new URLSearchParams({google_token_hash:p.tokenHash,google_type:p.verifyType,return_to:p.returnTo});window.location.replace(p.returnTo+'#'+h.toString());}</script></body></html>`);
      }

      const hash = new URLSearchParams({
        google_token_hash: tokenHash,
        google_type: 'magiclink',
        return_to: returnTo,
      });
      return res.redirect(`${returnTo}#${hash.toString()}`);
    } catch (err: any) {
      console.warn('Google OAuth callback error:', err?.message || err);
      return renderOAuthErrorRedirect(res, 'Authentication failed. Please try again.', returnTo, mode);
    }
  }
);

// 0. Authenticated Deep Research endpoint (Gemini + DeepSeek + Platform Published Resources)
app.post(
  '/api/research/deep',
  requireAuth,
  (req, res, next) => researchLimiter.middleware(req, res, next),
  async (req: AuthedRequest, res: Response) => {
    const rawTopic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
    const requestedSources: string[] = Array.isArray(req.body?.sources)
      ? req.body.sources.filter((s: unknown): s is string => typeof s === 'string')
      : ['gemini', 'deepseek', 'platform'];

    if (!rawTopic || rawTopic.length < 3) {
      return res.status(400).json({ error: 'Please provide a research topic of at least 3 characters.' });
    }
    if (rawTopic.length > 400) {
      return res.status(400).json({ error: 'Research topic must be 400 characters or fewer.' });
    }

    const useGemini = requestedSources.includes('gemini');
    const useDeepseek = requestedSources.includes('deepseek');
    const usePlatform = requestedSources.includes('platform');

    const safeTopic = rawTopic.replace(/\s+/g, ' ');
    const queryTokens = safeTopic
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3)
      .slice(0, 8);

    const matchScore = (text: string): number => {
      if (queryTokens.length === 0) return 0;
      const hay = text.toLowerCase();
      return queryTokens.reduce((acc, tok) => (hay.includes(tok) ? acc + 1 : acc), 0);
    };

    const researchSystemPrompt =
      'You are a senior Pan-African policy and leadership research analyst for the Golden Minds Africa Fellowship. ' +
      'Provide rigorous, structured, evidence-grounded deep research formatted in clean Markdown with these exact sections: ' +
      '1) Executive Summary, 2) Key Findings & Context, 3) Strategic & Policy Implications for Africa, 4) Actionable Recommendations, and 5) Further Questions for Inquiry. ' +
      'Never fabricate statistics, treaties, or citations—explicitly flag where primary data should be verified.';

    // 1. Gather platform published resources first so AI providers can ground against them when available
    interface PlatformResourceItem {
      id: string;
      title: string;
      source: 'Community Post' | 'Core Publication';
      type: string;
      author: string;
      excerpt: string;
      date: string;
      route: string;
      score: number;
    }

    const fetchPlatformResources = async (): Promise<{
      status: 'ok' | 'empty' | 'error';
      items: PlatformResourceItem[];
      error?: string;
    }> => {
      if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
        return { status: 'error', items: [], error: 'Supabase is not configured on the server.' };
      }

      const items: PlatformResourceItem[] = [];
      const userHeaders = {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${req.authUser?.token || SUPABASE_ANON_KEY}`,
      };

      const adminHeaders = SUPABASE_SERVICE_ROLE_KEY
        ? {
            apikey: SUPABASE_SERVICE_ROLE_KEY,
            Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          }
        : userHeaders;

      try {
        const [postsRes, pubsRes] = await Promise.all([
          fetch(
            `${SUPABASE_URL}/rest/v1/posts?select=id,title,content,author_id,type,tags,created_at&order=created_at.desc&limit=50`,
            { headers: userHeaders }
          ).catch(() => null),
          fetch(
            `${SUPABASE_URL}/rest/v1/admin_state?select=value&key=eq.publications&limit=1`,
            { headers: adminHeaders }
          ).catch(() => null),
        ]);

        if (postsRes && postsRes.ok) {
          const postsData: any = await postsRes.json();
          if (Array.isArray(postsData) && postsData.length > 0) {
            const authorIds = Array.from(new Set(postsData.map((p: any) => p.author_id).filter(Boolean)));
            const authorNameMap: Record<string, string> = {};
            if (authorIds.length > 0) {
              const idFilter = authorIds.map((id) => `"${String(id).replace(/[^0-9a-f-]/gi, '')}"`).join(',');
              const profRes = await fetch(
                `${SUPABASE_URL}/rest/v1/profiles?id=in.(${encodeURIComponent(idFilter)})&select=id,full_name`,
                { headers: adminHeaders }
              ).catch(() => null);
              if (profRes && profRes.ok) {
                const profRows: any = await profRes.json();
                if (Array.isArray(profRows)) {
                  profRows.forEach((pr: any) => {
                    authorNameMap[String(pr.id)] = String(pr.full_name || 'Fellow');
                  });
                }
              }
            }

            for (const p of postsData) {
              const title = String(p.title || 'Fellowship Post');
              const content = String(p.content || '');
              const category = String(p.type || 'post');
              const tagsText = Array.isArray(p.tags) ? p.tags.join(' ') : '';
              const score = matchScore(`${title} ${content} ${category} ${tagsText}`);
              items.push({
                id: `post-${p.id}`,
                title,
                source: 'Community Post',
                type: category,
                author: authorNameMap[String(p.author_id)] || 'Fellow',
                excerpt: content.slice(0, 260),
                date: String(p.created_at || '').slice(0, 10),
                route: '/ecosystem',
                score,
              });
            }
          }
        }

        if (pubsRes && pubsRes.ok) {
          const pubsData: any = await pubsRes.json();
          const rawList = Array.isArray(pubsData) && pubsData[0]?.value ? pubsData[0].value : [];
          if (Array.isArray(rawList)) {
            for (const pub of rawList) {
              if (pub?.status === 'Draft') continue;
              const title = String(pub.title || 'Published Resource');
              const content = String(pub.content || '');
              const type = String(pub.type || 'Publication');
              const track = String(pub.track || '');
              const score = matchScore(`${title} ${content} ${type} ${track}`);
              items.push({
                id: `pub-${pub.id || title}`,
                title,
                source: 'Core Publication',
                type,
                author: String(pub.author || 'Golden Minds Africa'),
                excerpt: content.slice(0, 260),
                date: String(pub.date || ''),
                route: '/knowledge',
                score,
              });
            }
          }
        }

        const matched = items
          .filter((i) => i.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 12);

        return {
          status: matched.length > 0 ? 'ok' : 'empty',
          items: matched,
        };
      } catch (err: any) {
        return {
          status: 'error',
          items: [],
          error: err?.message || 'Unable to query platform published resources.',
        };
      }
    };

    const platformResult = usePlatform
      ? await fetchPlatformResources()
      : { status: 'empty' as const, items: [] as PlatformResourceItem[] };

    const groundedContext =
      platformResult.items.length > 0
        ? '\n\nRelevant Golden Minds Africa published platform resources (reference where applicable):\n' +
          platformResult.items
            .slice(0, 6)
            .map((item, idx) => `${idx + 1}. [${item.source} - ${item.type}] "${item.title}" by ${item.author}: ${item.excerpt}`)
            .join('\n')
        : '';

    const runGemini = async () => {
      if (!useGemini) return { status: 'skipped' as const };
      try {
        const ai = getAIClient();
        const prompt = `Conduct deep research on the following topic for Golden Minds Africa Fellows:\n\n"${safeTopic}"${groundedContext}`;
        try {
          const response = await ai.models.generateContent({
            model: PRIMARY_MODEL,
            contents: prompt,
            config: { systemInstruction: researchSystemPrompt },
          });
          return {
            status: 'ok' as const,
            model: PRIMARY_MODEL,
            content: response.text || '',
          };
        } catch (primaryErr: any) {
          const parsed = parseGeminiError(primaryErr);
          if (parsed.isAuthOrBilling) {
            console.warn('Deep research Gemini auth/billing error:', parsed.message);
            return { status: 'error' as const };
          }
          const fallbackResponse = await ai.models.generateContent({
            model: FALLBACK_MODEL,
            contents: prompt,
            config: { systemInstruction: researchSystemPrompt },
          });
          return {
            status: 'ok' as const,
            model: FALLBACK_MODEL,
            content: fallbackResponse.text || '',
          };
        }
      } catch (err: any) {
        const parsed = parseGeminiError(err);
        console.warn('Deep research Gemini error:', parsed.message);
        return { status: 'error' as const };
      }
    };

    const runDeepseek = async () => {
      if (!useDeepseek) return { status: 'skipped' as const };
      const apiKey = (process.env.DEEPSEEK_API_KEY || '').trim();
      if (!apiKey) {
        console.warn('Deep research DeepSeek skipped: DEEPSEEK_API_KEY not configured.');
        return { status: 'unconfigured' as const };
      }
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 35_000);
        const response = await fetch('https://api.deepseek.com/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: 'deepseek-chat',
            messages: [
              { role: 'system', content: researchSystemPrompt },
              {
                role: 'user',
                content: `Conduct deep research on the following topic for Golden Minds Africa Fellows:\n\n"${safeTopic}"${groundedContext}`,
              },
            ],
            temperature: 0.3,
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);

        if (!response.ok) {
          const errText = await response.text().catch(() => '');
          console.warn(`Deep research DeepSeek HTTP ${response.status}:`, errText.slice(0, 400));
          return { status: 'error' as const };
        }

        const data: any = await response.json();
        const content = data?.choices?.[0]?.message?.content || '';
        return {
          status: 'ok' as const,
          model: data?.model || 'deepseek-chat',
          content: String(content),
        };
      } catch (err: any) {
        console.warn('Deep research DeepSeek error:', err?.message || err);
        return { status: 'error' as const };
      }
    };

    const [geminiRes, deepseekRes] = await Promise.all([runGemini(), runDeepseek()]);

    return res.json({
      topic: safeTopic,
      generatedAt: new Date().toISOString(),
      providers: {
        gemini: geminiRes,
        deepseek: deepseekRes,
        platform: usePlatform ? platformResult : { status: 'skipped', items: [] },
      },
    });
  }
);

// 1. Authenticated Unary Content Generation endpoint
app.post(
  '/api/gemini/generate',
  requireAuth,
  (req, res, next) => generateLimiter.middleware(req, res, next),
  async (req: AuthedRequest, res: Response) => {
    try {
      const ai = getAIClient();
      const { contents, model, config, systemInstruction } = req.body || {};
      if (!contents) {
        return res.status(400).json({ error: 'Missing required "contents" field.' });
      }
      const targetModel = mapRequestedModel(model);

      const mergedConfig: any = {
        ...(config || {}),
        ...(systemInstruction ? { systemInstruction } : {}),
      };

      try {
        const response = await ai.models.generateContent({
          model: targetModel,
          contents,
          config: mergedConfig,
        });

        return res.json({
          text: response.text || '',
          candidates: response.candidates || [],
        });
      } catch (primaryErr: any) {
        const parsed = parseGeminiError(primaryErr);
        if (parsed.isAuthOrBilling) {
          return res.status(parsed.status).json({ error: parsed.message });
        }

        console.warn(`Primary model (${targetModel}) failed on server, retrying fallback:`, parsed.message);
        if (targetModel !== FALLBACK_MODEL) {
          const fallbackResponse = await ai.models.generateContent({
            model: FALLBACK_MODEL,
            contents,
            config: mergedConfig,
          });

          return res.json({
            text: fallbackResponse.text || '',
            candidates: fallbackResponse.candidates || [],
            fallbackUsed: true,
          });
        }
        throw primaryErr;
      }
    } catch (error: any) {
      const parsed = parseGeminiError(error);
      console.warn('Server Gemini generate notice:', parsed.message);
      return res.status(parsed.status).json({
        error: parsed.message,
      });
    }
  }
);

// 2. Authenticated SSE Streaming Content Generation endpoint
app.post(
  '/api/gemini/stream',
  requireAuth,
  (req, res, next) => streamLimiter.middleware(req, res, next),
  async (req: AuthedRequest, res: Response) => {
    const { contents, model, config, systemInstruction } = req.body || {};
    if (!contents) {
      return res.status(400).json({ error: 'Missing required "contents" field.' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    try {
      const ai = getAIClient();
      const targetModel = mapRequestedModel(model);

      const mergedConfig: any = {
        ...(config || {}),
        ...(systemInstruction ? { systemInstruction } : {}),
      };

      const stream = await ai.models.generateContentStream({
        model: targetModel,
        contents,
        config: mergedConfig,
      });

      for await (const chunk of stream) {
        const payload = JSON.stringify({
          text: chunk.text || '',
          candidates: chunk.candidates || [],
        });
        res.write(`data: ${payload}\n\n`);
      }

      res.write('data: [DONE]\n\n');
      res.end();
    } catch (error: any) {
      const parsed = parseGeminiError(error);
      console.warn('Server Gemini stream notice:', parsed.message);
      res.write(`data: ${JSON.stringify({ error: parsed.message })}\n\n`);
      res.end();
    }
  }
);

// 3. Server-verified Attendance Check-In endpoint
app.post(
  '/api/attendance/check-in',
  requireAuth,
  (req, res, next) => attendanceLimiter.middleware(req, res, next),
  async (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const { session_id, latitude, longitude } = req.body || {};

    if (typeof session_id !== 'string' || !UUID_REGEX.test(session_id)) {
      return res.status(400).json({ error: 'A valid session_id is required.' });
    }
    if (
      typeof latitude !== 'number' ||
      typeof longitude !== 'number' ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 || latitude > 90 ||
      longitude < -180 || longitude > 180
    ) {
      return res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
    }

    if (!SUPABASE_SERVICE_ROLE_KEY) {
      return res.status(503).json({
        error: 'Attendance verification requires SUPABASE_SERVICE_ROLE_KEY on the server.',
      });
    }

    const adminHeaders = {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    };

    try {
      // Load session record and verify it is active and currently open
      const sessionRes = await fetch(
        `${SUPABASE_URL}/rest/v1/sessions?id=eq.${encodeURIComponent(session_id)}&select=id,title,venue_name,venue_lat,venue_lng,radius_meters,starts_at,ends_at,is_active&limit=1`,
        { headers: adminHeaders }
      );

      if (!sessionRes.ok) {
        return res.status(502).json({ error: 'Unable to load session metadata.' });
      }

      const sessions: any[] = await sessionRes.json();
      const session = sessions[0];
      if (!session || !session.is_active) {
        return res.status(404).json({ error: 'Session not found or no longer active.' });
      }

      const nowMs = Date.now();
      const startsMs = new Date(session.starts_at).getTime();
      const endsMs = new Date(session.ends_at).getTime();
      if (nowMs < startsMs || nowMs > endsMs) {
        return res.status(400).json({ error: 'This session is not currently open for check-in.' });
      }

      // Compute geo verification strictly server-side
      let geoVerified = false;
      if (typeof session.venue_lat === 'number' && typeof session.venue_lng === 'number') {
        const radius = typeof session.radius_meters === 'number' ? session.radius_meters : 250;
        const distance = haversineMeters(latitude, longitude, session.venue_lat, session.venue_lng);
        if (distance > radius) {
          return res.status(403).json({
            error: `You appear to be ${Math.round(distance)}m away from ${session.venue_name || 'the venue'} (allowed radius: ${radius}m).`,
          });
        }
        geoVerified = true;
      }

      const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/attendance`, {
        method: 'POST',
        headers: {
          ...adminHeaders,
          Prefer: 'return=representation',
        },
        body: JSON.stringify({
          session_id: session.id,
          user_id: user.id, // Always derived from verified JWT
          status: 'present',
          geo_verified: geoVerified,
          latitude,
          longitude,
        }),
      });

      if (insertRes.status === 409) {
        return res.status(409).json({ error: 'You have already checked in for this session.' });
      }
      if (!insertRes.ok) {
        const errBody = await insertRes.text();
        if (/duplicate|unique/i.test(errBody)) {
          return res.status(409).json({ error: 'You have already checked in for this session.' });
        }
        console.warn('Attendance insert failed:', insertRes.status, errBody);
        return res.status(502).json({ error: 'Failed to record attendance.' });
      }

      const rows: any[] = await insertRes.json();
      return res.status(201).json({
        attendance: rows[0] || {
          session_id: session.id,
          status: 'present',
          geo_verified: geoVerified,
          created_at: new Date().toISOString(),
        },
        session_title: session.title,
      });
    } catch (err) {
      console.error('Attendance check-in error:', err);
      return res.status(500).json({ error: 'Unexpected error during check-in.' });
    }
  }
);

// 3b. Authenticated Stripe Checkout Session creation (server-calculated ZAR amounts)
const ALLOWED_MEMBERSHIP_MONTHS = new Set([1, 3, 6]);
const MEMBERSHIP_RATE_CENTS_ZAR = 100 * 100; // R100.00/month in cents
const MIN_DONATION_ZAR = 50;
const MAX_DONATION_ZAR = 1_000_000;

app.post(
  '/api/payments/create-checkout-session',
  requireAuth,
  (req, res, next) => paymentLimiter.middleware(req, res, next),
  async (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const stripe = getStripeClient();

    if (!stripe) {
      return res.status(503).json({
        error: 'Payments are not yet configured. Please set STRIPE_SECRET_KEY on the server.',
      });
    }
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return res.status(503).json({
        error: 'Payment recording requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server.',
      });
    }

    const body = req.body || {};
    const paymentType = body.type;

    let amountCents = 0;
    let months: number | null = null;
    let reason = '';
    let note = '';
    let isAnonymous = false;
    let productName = '';
    let productDescription = '';

    if (paymentType === 'membership') {
      const requestedMonths = Number(body.months);
      if (!Number.isInteger(requestedMonths) || !ALLOWED_MEMBERSHIP_MONTHS.has(requestedMonths)) {
        return res.status(400).json({ error: 'Membership duration must be 1, 3, or 6 months.' });
      }
      months = requestedMonths;
      amountCents = requestedMonths * MEMBERSHIP_RATE_CENTS_ZAR;
      reason = `Monthly Membership Dues (${requestedMonths} ${requestedMonths === 1 ? 'Month' : 'Months'})`;
      productName = `Golden Minds Africa Membership (${requestedMonths} ${requestedMonths === 1 ? 'Month' : 'Months'})`;
      productDescription = 'Official fellowship membership dues at R100/month (ZAR).';
    } else if (paymentType === 'donation') {
      const rawAmount = Number(body.amountZar);
      if (!Number.isFinite(rawAmount) || rawAmount < MIN_DONATION_ZAR || rawAmount > MAX_DONATION_ZAR) {
        return res.status(400).json({
          error: `Donation amount must be between R${MIN_DONATION_ZAR} and R${MAX_DONATION_ZAR.toLocaleString()}.`,
        });
      }
      const roundedZar = Math.round(rawAmount);
      amountCents = roundedZar * 100;
      const rawReason = typeof body.reason === 'string' ? body.reason.trim() : '';
      reason = (rawReason || 'Continental Impact Donation').slice(0, 200);
      note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '';
      isAnonymous = Boolean(body.isAnonymous);
      productName = `Golden Minds Africa Donation — ${reason}`;
      productDescription = isAnonymous
        ? 'Anonymous impact contribution (ZAR).'
        : 'Impact contribution to Golden Minds Africa fellowship initiatives (ZAR).';
    } else {
      return res.status(400).json({ error: 'Invalid payment type. Must be "membership" or "donation".' });
    }

    const baseUrl = resolveAppBaseUrl(req);

    try {
      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        customer_email: user.email,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: 'zar',
              unit_amount: amountCents,
              product_data: {
                name: productName,
                description: productDescription,
              },
            },
          },
        ],
        metadata: {
          user_id: user.id,
          payment_type: paymentType,
          months: months !== null ? String(months) : '',
          reason,
          is_anonymous: isAnonymous ? 'true' : 'false',
        },
        success_url: `${baseUrl}/contributions?payment=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/contributions?payment=cancelled`,
      });

      if (!session.url) {
        return res.status(502).json({ error: 'Stripe did not return a checkout URL.' });
      }

      // Persist pending transaction strictly server-side using service role
      const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/payments`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          user_id: user.id,
          stripe_session_id: session.id,
          payment_type: paymentType,
          months,
          amount_cents: amountCents,
          currency: 'zar',
          reason,
          note,
          is_anonymous: isAnonymous,
          status: 'pending',
        }),
      });

      if (!insertRes.ok) {
        const errBody = await insertRes.text();
        console.error('Failed to record pending payment row:', insertRes.status, errBody);
        return res.status(502).json({
          error: 'Could not initialize payment record. Ensure the payments migration has been run.',
        });
      }

      return res.status(201).json({
        url: session.url,
        sessionId: session.id,
      });
    } catch (err: any) {
      console.error('Stripe checkout session error:', err?.message || err);
      return res.status(500).json({ error: 'Unable to start Stripe checkout session.' });
    }
  }
);

// 3c. Public Certificate Verification Registry (real Supabase lookup, passed=true only)
app.get(
  '/api/verify/:certificateCode',
  (req, res, next) => verifyLimiter.middleware(req, res, next),
  async (req: Request, res: Response) => {
    const rawCode = String(req.params.certificateCode || '').trim().toUpperCase();
    if (!rawCode || !/^[A-Z0-9-]{6,40}$/.test(rawCode)) {
      return res.status(400).json({ error: 'Invalid certificate code format.' });
    }
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return res.status(503).json({ error: 'Verification registry is temporarily unavailable.' });
    }

    try {
      const certRes = await fetch(
        `${SUPABASE_URL}/rest/v1/certifications?certificate_code=eq.${encodeURIComponent(rawCode)}&passed=eq.true&select=user_id,certificate_code,score,awarded_at,passed&limit=1`,
        {
          headers: {
            apikey: SUPABASE_SERVICE_ROLE_KEY,
            Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          },
        }
      );

      if (!certRes.ok) {
        console.warn('Certificate verification query error:', certRes.status);
        return res.status(502).json({ error: 'Unable to query verification registry.' });
      }

      const rows: any = await certRes.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        return res.status(404).json({ verified: false, error: 'No awarded certificate found for this code.' });
      }

      const cert = rows[0];
      let holderName = 'Golden Minds Africa Fellow';
      if (cert.user_id) {
        const profRes = await fetch(
          `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(cert.user_id)}&select=full_name&limit=1`,
          {
            headers: {
              apikey: SUPABASE_SERVICE_ROLE_KEY,
              Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
            },
          }
        ).catch(() => null);
        if (profRes && profRes.ok) {
          const profRows: any = await profRes.json();
          if (Array.isArray(profRows) && profRows[0]?.full_name) {
            holderName = String(profRows[0].full_name);
          }
        }
      }

      const numericScore = typeof cert.score === 'number' ? cert.score : null;
      const classification =
        numericScore === null
          ? 'Graduate'
          : numericScore >= 85
          ? 'Distinction'
          : numericScore >= 70
          ? 'Merit'
          : 'Pass';

      return res.json({
        verified: true,
        certificate: {
          certificateCode: String(cert.certificate_code),
          name: holderName,
          score: numericScore,
          classification,
          issueDate: cert.awarded_at || null,
          issuer: 'Golden Minds Africa Fellowship',
          track: 'Leadership, Governance & Global Affairs Fellowship',
          status: 'Verified',
        },
      });
    } catch (err) {
      console.error('Certificate verification exception:', err);
      return res.status(500).json({ error: 'Unable to verify certificate right now.' });
    }
  }
);

// 3d. Secretariat Capstone Review & Certificate Award Endpoints
app.get('/api/admin/certifications', requireAuth, async (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(503).json({ error: 'Server database access is not configured.' });
  }
  const role = await getServerUserRole(user.id);
  if (!role || !CERTIFICATE_AWARD_ROLES.has(role)) {
    return res.status(403).json({ error: 'Only Administrators, Secretary General, or Program Director may review certifications.' });
  }

  try {
    const certRes = await fetch(
      `${SUPABASE_URL}/rest/v1/certifications?select=user_id,passed,score,capstone_brief,certificate_code,awarded_at,updated_at&order=updated_at.desc&limit=200`,
      {
        headers: {
          apikey: SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        },
      }
    );
    if (!certRes.ok) {
      return res.status(502).json({ error: 'Unable to load certification submissions.' });
    }
    const certs: any[] = (await certRes.json()) || [];
    const userIds = Array.from(new Set(certs.map((c) => c.user_id).filter(Boolean)));
    const nameMap: Record<string, string> = {};
    if (userIds.length > 0) {
      const idFilter = userIds.map((id) => `"${String(id).replace(/[^0-9a-f-]/gi, '')}"`).join(',');
      const profRes = await fetch(
        `${SUPABASE_URL}/rest/v1/profiles?id=in.(${encodeURIComponent(idFilter)})&select=id,full_name`,
        {
          headers: {
            apikey: SUPABASE_SERVICE_ROLE_KEY,
            Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          },
        }
      ).catch(() => null);
      if (profRes && profRes.ok) {
        const profs: any[] = (await profRes.json()) || [];
        profs.forEach((p) => {
          nameMap[String(p.id)] = String(p.full_name || 'Fellow');
        });
      }
    }

    return res.json({
      certifications: certs.map((c) => ({
        userId: c.user_id,
        fellowName: nameMap[String(c.user_id)] || 'Fellow',
        passed: Boolean(c.passed),
        score: c.score,
        capstoneBrief: c.capstone_brief || '',
        certificateCode: c.certificate_code || null,
        awardedAt: c.awarded_at || null,
        updatedAt: c.updated_at || null,
      })),
    });
  } catch (err) {
    console.error('Admin certifications list error:', err);
    return res.status(500).json({ error: 'Unable to fetch certification submissions.' });
  }
});

app.post('/api/admin/certifications/award', requireAuth, async (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(503).json({ error: 'Server database access is not configured.' });
  }
  const role = await getServerUserRole(user.id);
  if (!role || !CERTIFICATE_AWARD_ROLES.has(role)) {
    return res.status(403).json({ error: 'Only Administrators, Secretary General, or Program Director may award certificates.' });
  }

  const targetUserId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
  const passed = Boolean(req.body?.passed);
  const rawScore = Number(req.body?.score);

  if (!UUID_REGEX.test(targetUserId)) {
    return res.status(400).json({ error: 'Valid fellow userId is required.' });
  }
  if (!Number.isFinite(rawScore) || rawScore < 0 || rawScore > 100) {
    return res.status(400).json({ error: 'Score must be a number between 0 and 100.' });
  }

  const score = Math.round(rawScore);
  const nowIso = new Date().toISOString();
  const year = new Date().getUTCFullYear();
  const codeSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const certificateCode = passed ? `GMF-${year}-${codeSuffix}` : null;

  try {
    const patchRes = await fetch(
      `${SUPABASE_URL}/rest/v1/certifications?user_id=eq.${encodeURIComponent(targetUserId)}`,
      {
        method: 'PATCH',
        headers: {
          apikey: SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({
          passed,
          score,
          certificate_code: certificateCode,
          awarded_at: passed ? nowIso : null,
          updated_at: nowIso,
        }),
      }
    );

    if (!patchRes.ok) {
      const errText = await patchRes.text();
      console.warn('Certificate award patch failed:', patchRes.status, errText);
      return res.status(502).json({ error: 'Could not update certification record.' });
    }

    const updatedRows: any[] = (await patchRes.json()) || [];
    if (updatedRows.length === 0) {
      return res.status(404).json({ error: 'Certification submission not found for this fellow.' });
    }

    await writeServerAuditLog(
      user.id,
      user.email || 'Secretariat',
      passed ? `Awarded fellowship certificate (${certificateCode}, score ${score})` : `Reviewed capstone submission (not awarded, score ${score})`,
      targetUserId,
      'Security'
    );

    return res.json({
      certification: updatedRows[0],
    });
  } catch (err) {
    console.error('Certificate award exception:', err);
    return res.status(500).json({ error: 'Unable to process certificate award.' });
  }
});

// 3e. Server-Side Quiz Grading Endpoint (authoritative score written via service role)
app.post(
  '/api/learning/quiz/submit',
  requireAuth,
  (req, res, next) => quizLimiter.middleware(req, res, next),
  async (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
    const answers = req.body?.answers;

    if (!sessionId || !QUIZ_ANSWER_KEYS[sessionId]) {
      return res.status(400).json({ error: 'Unknown curriculum session.' });
    }
    const key = QUIZ_ANSWER_KEYS[sessionId];
    if (!Array.isArray(answers) || answers.length !== key.length) {
      return res.status(400).json({ error: 'Please answer every knowledge check question.' });
    }

    let correct = 0;
    for (let i = 0; i < key.length; i++) {
      if (Number(answers[i]) === key[i]) correct++;
    }
    const score = Math.round((correct / key.length) * 100);

    if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) {
      try {
        const upsertRes = await fetch(
          `${SUPABASE_URL}/rest/v1/learning_progress?on_conflict=user_id,session_id`,
          {
            method: 'POST',
            headers: {
              apikey: SUPABASE_SERVICE_ROLE_KEY,
              Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
              'Content-Type': 'application/json',
              Prefer: 'resolution=merge-duplicates,return=minimal',
            },
            body: JSON.stringify({
              user_id: user.id,
              session_id: sessionId,
              is_read: true,
              quiz_score: score,
              quiz_attempted: true,
              updated_at: new Date().toISOString(),
            }),
          }
        );
        if (!upsertRes.ok) {
          console.warn('Quiz score persist failed:', upsertRes.status, await upsertRes.text().catch(() => ''));
          return res.status(502).json({ error: 'Score could not be recorded right now.' });
        }
      } catch (err) {
        console.warn('Quiz score persist exception:', err);
        return res.status(500).json({ error: 'Score could not be recorded right now.' });
      }
    }

    return res.json({
      sessionId,
      correct,
      total: key.length,
      score,
      correctIndices: key,
    });
  }
);

// 3f. Rate-limited Newsletter Subscription Endpoint
const NEWSLETTER_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
app.post(
  '/api/newsletter/subscribe',
  (req, res, next) => newsletterLimiter.middleware(req, res, next),
  async (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email || email.length > 254 || !NEWSLETTER_EMAIL_REGEX.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return res.status(503).json({ error: 'Newsletter service is temporarily unavailable.' });
    }

    try {
      const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/subscribers`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          email,
          subscribed_at: new Date().toISOString(),
          consent_at: new Date().toISOString(),
        }),
      });

      if (insertRes.status === 409) {
        return res.json({ success: true, message: 'This email is already subscribed to our dispatch.' });
      }
      if (!insertRes.ok) {
        const body = await insertRes.text().catch(() => '');
        if (/duplicate|unique/i.test(body)) {
          return res.json({ success: true, message: 'This email is already subscribed to our dispatch.' });
        }
        console.warn('Newsletter insert error:', insertRes.status, body);
        return res.status(502).json({ error: 'Unable to complete subscription right now.' });
      }

      return res.status(201).json({ success: true, message: 'Thank you for subscribing to the dispatch.' });
    } catch (err) {
      console.warn('Newsletter exception:', err);
      return res.status(500).json({ error: 'Unable to complete subscription right now.' });
    }
  }
);

// 4. WebSocket Server for Live API Voice (Origin check + first-frame JWT auth + Rate limit)
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  const rawUrl = request.url || '';
  if (!rawUrl.startsWith('/api/gemini/live')) {
    return;
  }

  // Validate Origin header strictly against configured origins & direct Host header
  if (!isAllowedOrigin(request.headers.origin, request.headers.host)) {
    socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }

  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit('connection', ws, request);
  });
});

wss.on('connection', (clientWs: WebSocket, request) => {
  let liveSession: any = null;
  let authenticated = false;

  const authTimeout = setTimeout(() => {
    if (!authenticated && clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify({ type: 'error', message: 'Authentication timeout.' }));
      clientWs.close(4001, 'Auth timeout');
    }
  }, 2000);

  const startLiveSession = async (userId: string) => {
    const rateCheck = liveLimiter.check(userId);
    if (!rateCheck.allowed) {
      clientWs.send(JSON.stringify({ type: 'error', message: 'Rate limit exceeded. Please try again shortly.' }));
      clientWs.close(4029, 'Rate limit exceeded');
      return;
    }

    try {
      const ai = getAIClient();
      const urlObj = new URL(request.url || '', `http://${request.headers.host || 'localhost'}`);
      const voiceName = urlObj.searchParams.get('voice') || 'Zephyr';

      liveSession = await ai.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName } },
          },
          systemInstruction: 'You are an intelligent audio guide for Golden Minds Africa. Keep responses punchy, relevant, and inspiring.',
          outputAudioTranscription: {},
          inputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: 'connected' }));
            }
          },
          onmessage: (message: any) => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({
                type: 'message',
                data: message,
              }));
            }
          },
          onerror: (err: any) => {
            const parsed = parseGeminiError(err);
            console.warn('Live API Session notice:', parsed.message);
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({
                type: 'error',
                message: 'Voice session encountered an error.',
              }));
            }
          },
          onclose: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: 'closed' }));
              clientWs.close();
            }
          },
        },
      });
    } catch (initErr: any) {
      const parsed = parseGeminiError(initErr);
      console.warn('Failed to initialize Gemini Live session:', parsed.message);
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({
          type: 'error',
          message: 'Unable to start voice session right now.',
        }));
        clientWs.close();
      }
    }
  };

  clientWs.on('message', async (data: any) => {
    try {
      const parsed = JSON.parse(data.toString());
      if (!authenticated) {
        if (parsed.type !== 'auth' || typeof parsed.token !== 'string') {
          clientWs.close(4001, 'Authentication required');
          return;
        }
        clearTimeout(authTimeout);
        const authResult = await verifySupabaseToken(parsed.token);
        if (!authResult.user) {
          clientWs.send(JSON.stringify({ type: 'error', message: 'Invalid session.' }));
          clientWs.close(4001, 'Unauthorized');
          return;
        }
        authenticated = true;
        await startLiveSession(authResult.user.id);
        return;
      }

      if (!liveSession) return;
      if (parsed.type === 'audio' && parsed.data) {
        liveSession.sendRealtimeInput({
          audio: { data: parsed.data, mimeType: parsed.mimeType || 'audio/pcm;rate=16000' },
        });
      } else if (parsed.type === 'text' && parsed.text) {
        liveSession.sendRealtimeInput({
          text: parsed.text,
        });
      }
    } catch (parseErr) {
      console.warn('Error handling client live message:', parseErr);
    }
  });

  clientWs.on('close', () => {
    clearTimeout(authTimeout);
    try {
      if (liveSession) {
        liveSession.close();
      }
    } catch {}
  });

  clientWs.on('error', () => {
    clearTimeout(authTimeout);
    try {
      if (liveSession) {
        liveSession.close();
      }
    } catch {}
  });
});

// Setup Vite middleware in dev or static files in production
async function startServer() {
  // Return JSON 404 for unknown /api/* paths instead of serving index.html
  app.all('/api/*', (_req, res) => {
    return res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
