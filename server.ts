import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';
import Stripe from 'stripe';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);

// Trust reverse proxy headers (e.g. X-Forwarded-Host) for origin validation in hosted environments
app.set('trust proxy', true);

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

// Verify Supabase JWT strictly against Supabase Auth server
async function verifySupabaseToken(token: string): Promise<{ user: VerifiedAuthUser | null; status: number; error?: string }> {
  if (!token) {
    return { user: null, status: 401, error: 'Authentication required. Please sign in.' };
  }
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return {
      user: null,
      status: 503,
      error: 'Server authentication is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY.',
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

function isAllowedOrigin(originHeader: string | undefined, hostHeader: string | undefined, forwardedHost?: string | string[]): boolean {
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

  const originHost = parsedOrigin.host.toLowerCase();
  const candidates = new Set<string>();
  if (hostHeader) candidates.add(hostHeader.toLowerCase());
  if (typeof forwardedHost === 'string') {
    forwardedHost.split(',').forEach((h) => candidates.add(h.trim().toLowerCase()));
  }

  return candidates.has(originHost);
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
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return `${parsed.protocol}//${parsed.host}`;
      }
    } catch {}
  }

  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  if (originHeader && isAllowedOrigin(originHeader, req.headers.host, req.headers['x-forwarded-host'])) {
    try {
      const parsed = new URL(originHeader);
      return `${parsed.protocol}//${parsed.host}`;
    } catch {}
  }

  const host = req.get('host') || `localhost:${PORT}`;
  const proto = req.protocol === 'https' || req.protocol === 'http' ? req.protocol : 'https';
  return `${proto}://${host}`;
}

// Health check endpoint (minimal metadata only)
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    authConfigured: Boolean(SUPABASE_URL && SUPABASE_ANON_KEY),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
  });
});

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

// 4. WebSocket Server for Live API Voice (Origin check + JWT auth + Rate limit)
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', async (request, socket, head) => {
  const rawUrl = request.url || '';
  if (!rawUrl.startsWith('/api/gemini/live')) {
    return;
  }

  // Validate Origin header to prevent Cross-Site WebSocket Hijacking (CSWSH)
  if (!isAllowedOrigin(request.headers.origin, request.headers.host, request.headers['x-forwarded-host'])) {
    socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }

  let urlObj: URL;
  try {
    urlObj = new URL(rawUrl, `http://${request.headers.host || 'localhost'}`);
  } catch {
    socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }

  const token = urlObj.searchParams.get('token') || '';
  const authResult = await verifySupabaseToken(token);
  if (!authResult.user) {
    const statusLine = authResult.status === 503 ? '503 Service Unavailable' : '401 Unauthorized';
    socket.write(`HTTP/1.1 ${statusLine}\r\nConnection: close\r\n\r\n`);
    socket.destroy();
    return;
  }

  const rateCheck = liveLimiter.check(authResult.user.id);
  if (!rateCheck.allowed) {
    socket.write('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }

  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit('connection', ws, request);
  });
});

wss.on('connection', async (clientWs: WebSocket, request) => {
  let liveSession: any = null;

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
              message: parsed.message,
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

    clientWs.on('message', (data: any) => {
      try {
        const parsed = JSON.parse(data.toString());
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
      try {
        if (liveSession) {
          liveSession.close();
        }
      } catch {}
    });

    clientWs.on('error', () => {
      try {
        if (liveSession) {
          liveSession.close();
        }
      } catch {}
    });
  } catch (initErr: any) {
    const parsed = parseGeminiError(initErr);
    console.warn('Failed to initialize Gemini Live session:', parsed.message);
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify({
        type: 'error',
        message: parsed.message,
      }));
      clientWs.close();
    }
  }
});

// Setup Vite middleware in dev or static files in production
async function startServer() {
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
