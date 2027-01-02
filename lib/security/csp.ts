// Dependency-free: imported by next.config.ts and proxy.ts.
export const CSP_REPORT_PATH = '/api/csp-report';

export const CSP_REPORT_GROUP = 'csp-endpoint';

/** Paths rendered dynamically on every request, so Next can stamp the per-request nonce on its scripts. */
export const NONCE_PATH_PREFIXES = [
    '/admin',
    '/campaigns',
    '/feedback',
    '/forgot-password',
    '/help',
    '/join',
    '/library',
    '/profile',
    '/reset-password',
    '/settings',
    '/sign-in',
    '/sign-up',
];

/** Flip once the report-only nonce policy is clean in production reports. */
export const NONCE_CSP_ENFORCED = false;

/** The same switch for static pages: their policy keeps `'unsafe-inline'` for scripts either way */
export const STATIC_CSP_ENFORCED = false;

const isDev = process.env.NODE_ENV !== 'production';

/** Scripts injected by our own code: the YouTube player API, the Pusher HTTP fallback and Google Tag Manager */
const SCRIPT_HOSTS =
    'https://www.youtube.com https://js.pusher.com https://www.googletagmanager.com';

const ANALYTICS =
    'https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com';

/** Free battle maps of the catalog (lib/api/map-catalog.ts) */
const MAP_CATALOG = 'https://raw.githubusercontent.com/mbround18/vtt-maps/';

/** Inline scripts of our own components: PALETTE_BOOTSTRAP, PLAYER_VIEW_BOOTSTRAP. csp-policy.test.ts checks them. */
export const INLINE_SCRIPT_HASHES = [
    "'sha256-4TnunqdYoQtDOAKyugpIMtRjf0/QF/G4FJVmb5Y5944='",
    "'sha256-Tam6kBN7w77t9C6F0Ig6OYARnnZaUXvQAiPFGemDHfk='",
];

const REPORTING = [
    `report-uri ${CSP_REPORT_PATH}`,
    `report-to ${CSP_REPORT_GROUP}`,
];

function mediaOrigin(): string {
    try {
        const raw = process.env.NEXT_PUBLIC_MEDIA_BASE_URL;

        return raw ? ` ${new URL(raw).origin}` : '';
    } catch {
        return '';
    }
}

export function callOrigins(raw = process.env.LIVEKIT_URL): string {
    try {
        if (!raw) return '';

        const url = new URL(raw);

        const secure = url.protocol === 'wss:' || url.protocol === 'https:';

        const ws = secure ? 'wss' : 'ws';

        const http = secure ? 'https' : 'http';

        const cloud = url.hostname.endsWith('.livekit.cloud')
            ? ' https://*.livekit.cloud wss://*.livekit.cloud'
            : '';

        return ` ${http}://${url.host} ${ws}://${url.host}${cloud}`;
    } catch {
        return '';
    }
}

/** A self-hosted Pusher-protocol server (lib/pusher/config.ts) */
function pusherOrigins(): string {
    const host = process.env.NEXT_PUBLIC_PUSHER_WS_HOST?.trim();

    if (!host) return '';

    const port = process.env.NEXT_PUBLIC_PUSHER_WS_PORT?.trim();

    const address = port ? `${host}:${port}` : host;

    return ` wss://${address} ws://${address}`;
}

const RESOURCES = [
    "default-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "media-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' data: https://*.supabase.co wss://*.supabase.co${mediaOrigin()} https://*.pusher.com wss://*.pusher.com${pusherOrigins()}${callOrigins()} ${MAP_CATALOG} ${ANALYTICS}`,
    "frame-src 'self' https://www.youtube-nocookie.com",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
];

const FRAME_ANCESTORS = "frame-ancestors 'self'";

// frame-ancestors is ignored in report-only mode, so the enforced baseline carries it
export const ENFORCED_CSP = [
    FRAME_ANCESTORS,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...REPORTING,
].join('; ');

// static pages cannot carry a nonce, hence 'unsafe-inline' for scripts there
/** Once enforced it replaces the ENFORCED_CSP header of next.config, so it must repeat the baseline */
export function staticCsp(enforced = STATIC_CSP_ENFORCED): string {
    return [
        ...RESOURCES,
        ...(enforced ? [FRAME_ANCESTORS] : []),
        `script-src 'self' 'unsafe-inline' ${SCRIPT_HOSTS}${isDev ? " 'unsafe-eval'" : ''}`,
        ...REPORTING,
    ].join('; ');
}

export const STATIC_REPORT_ONLY_CSP = staticCsp(false);

export function staticCspHeaderName(enforced = STATIC_CSP_ENFORCED): string {
    return enforced
        ? 'Content-Security-Policy'
        : 'Content-Security-Policy-Report-Only';
}

/** Once enforced it replaces the ENFORCED_CSP header of next.config, so it must repeat the baseline */
export function nonceCsp(nonce: string, enforced = NONCE_CSP_ENFORCED): string {
    return [
        ...RESOURCES,
        ...(enforced ? [FRAME_ANCESTORS] : []),
        `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${INLINE_SCRIPT_HASHES.join(' ')} ${SCRIPT_HOSTS}${isDev ? " 'unsafe-eval'" : ''}`,
        ...REPORTING,
    ].join('; ');
}

export function nonceCspHeaderName(enforced = NONCE_CSP_ENFORCED): string {
    return enforced
        ? 'Content-Security-Policy'
        : 'Content-Security-Policy-Report-Only';
}

export function usesNonce(pathname: string): boolean {
    return NONCE_PATH_PREFIXES.some(
        (p) => pathname === p || pathname.startsWith(`${p}/`)
    );
}

export function newNonce(): string {
    return btoa(crypto.randomUUID());
}
