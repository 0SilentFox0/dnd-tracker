import { createHash, randomBytes } from 'node:crypto';

import 'server-only';
import { isSecureRequest } from '@/lib/utils/api/access/same-origin';

export const GOOGLE_AUTH_PATH = '/auth/google';

export const GOOGLE_CALLBACK_PATH = '/auth/google/callback';

export const GOOGLE_FLOW_COOKIE = 'g_oauth';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';

export const FLOW_COOKIE_MAX_AGE = 600;

export interface GoogleFlow {
    state: string;
    nonce: string;
    next: string;
}

export interface GoogleConfig {
    clientId: string;
    clientSecret: string;
}

export function googleConfig(): GoogleConfig | null {
    const clientId = process.env.GOOGLE_CLIENT_ID;

    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

    return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export function newGoogleFlow(next: string): GoogleFlow {
    return {
        state: randomBytes(16).toString('hex'),
        nonce: randomBytes(16).toString('hex'),
        next,
    };
}

// Supabase compares sha256(raw nonce) with the token's nonce claim: Google gets the hash, Supabase the raw value
export function hashNonce(nonce: string): string {
    return createHash('sha256').update(nonce).digest('hex');
}

export function buildGoogleAuthUrl(
    clientId: string,
    origin: string,
    flow: GoogleFlow
): string {
    const url = new URL(GOOGLE_AUTH_URL);

    url.searchParams.set('client_id', clientId);
    url.searchParams.set('redirect_uri', `${origin}${GOOGLE_CALLBACK_PATH}`);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'openid email profile');
    url.searchParams.set('prompt', 'select_account');
    url.searchParams.set('state', flow.state);
    url.searchParams.set('nonce', hashNonce(flow.nonce));

    return url.toString();
}

export function encodeFlow(flow: GoogleFlow): string {
    return Buffer.from(JSON.stringify(flow)).toString('base64url');
}

export function decodeFlow(raw: string | undefined): GoogleFlow | null {
    if (!raw) return null;

    try {
        const parsed: unknown = JSON.parse(
            Buffer.from(raw, 'base64url').toString('utf8')
        );

        if (typeof parsed !== 'object' || parsed === null) return null;

        const { state, nonce, next } = parsed as Record<string, unknown>;

        if (
            typeof state !== 'string' ||
            typeof nonce !== 'string' ||
            typeof next !== 'string'
        )
            return null;

        return { state, nonce, next };
    } catch {
        return null;
    }
}

export function flowCookieOptions(request: Request, maxAge: number) {
    return {
        httpOnly: true,
        sameSite: 'lax' as const,
        secure: isSecureRequest(request),
        path: GOOGLE_AUTH_PATH,
        maxAge,
    };
}

export function stateMatches(flow: GoogleFlow | null, state: string | null) {
    return !!flow && !!state && flow.state === state;
}

/** Returns the ID token, or null on any failure; never logs the secret or the response body. */
export async function exchangeGoogleCode(
    config: GoogleConfig,
    origin: string,
    code: string
): Promise<string | null> {
    const res = await fetch(GOOGLE_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            code,
            client_id: config.clientId,
            client_secret: config.clientSecret,
            redirect_uri: `${origin}${GOOGLE_CALLBACK_PATH}`,
            grant_type: 'authorization_code',
        }),
    });

    if (!res.ok) return null;

    const body = (await res.json()) as { id_token?: unknown };

    return typeof body.id_token === 'string' ? body.id_token : null;
}
