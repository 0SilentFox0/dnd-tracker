import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    YOUTUBE_IFRAME_API_SRC,
    YOUTUBE_NOCOOKIE_HOST,
} from '@/lib/constants/media/music';
import { PALETTE_BOOTSTRAP } from '@/lib/theme/client';
import { PLAYER_VIEW_BOOTSTRAP } from '@/lib/utils/common/browser/player-view';

type Csp = typeof import('@/lib/security/csp');

const ENV = {
    NODE_ENV: 'production',
    LIVEKIT_URL: 'wss://proj.livekit.cloud',
    NEXT_PUBLIC_MEDIA_BASE_URL: 'https://media.example.dev',
    NEXT_PUBLIC_PUSHER_WS_HOST: '',
    NEXT_PUBLIC_PUSHER_WS_PORT: '',
};

async function load(env: Partial<typeof ENV> = {}): Promise<Csp> {
    for (const [key, value] of Object.entries({ ...ENV, ...env }))
        vi.stubEnv(key, value);

    vi.resetModules();

    return import('@/lib/security/csp');
}

const directives = (policy: string): Record<string, string[]> =>
    Object.fromEntries(
        policy.split('; ').map((d) => {
            const [name, ...sources] = d.split(' ');

            return [name, sources];
        })
    );

/** Source matching of CSP3, enough for the sources this policy uses */
function allows(sources: string[], url: string): boolean {
    const scheme = `${url.split(':')[0]}:`;

    if (sources.includes(scheme)) return true;

    if (!url.includes('://')) return false;

    const target = new URL(url);

    return sources.some((source) => {
        const m = /^(\w+:)\/\/(\*\.)?([^/:]+)(?::(\d+))?(\/.*)?$/.exec(source);

        if (!m || m[1] !== target.protocol || (m[4] ?? '') !== target.port)
            return false;

        const host = m[2]
            ? target.hostname.endsWith(`.${m[3]}`)
            : target.hostname === m[3];

        return host && target.pathname.startsWith(m[5] ?? '/');
    });
}

const sha256 = (text: string) =>
    `'sha256-${createHash('sha256').update(text).digest('base64')}'`;

let csp: Csp;

beforeEach(async () => {
    csp = await load();
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
});

describe.each(['static', 'nonce'] as const)('the %s policy', (kind) => {
    const policy = (from = csp) =>
        directives(
            kind === 'static' ? from.STATIC_REPORT_ONLY_CSP : from.nonceCsp('n')
        );

    it.each([
        ['connect-src', 'Supabase API', 'https://proj.supabase.co/rest/v1/x'],
        ['connect-src', 'Supabase realtime', 'wss://proj.supabase.co/realtime'],
        [
            'connect-src',
            'Supabase upload host',
            'https://proj.storage.supabase.co/storage/v1/upload',
        ],
        ['connect-src', 'the media CDN', 'https://media.example.dev/a.mp3'],
        ['connect-src', 'the Pusher socket', 'wss://ws-eu.pusher.com/app/k'],
        [
            'connect-src',
            'the Pusher HTTP fallback',
            'https://sockjs-eu.pusher.com/pusher',
        ],
        ['connect-src', 'the LiveKit room', 'wss://proj.livekit.cloud/rtc'],
        [
            'connect-src',
            'LiveKit regions',
            'https://proj.livekit.cloud/settings/regions',
        ],
        [
            'connect-src',
            'a LiveKit region',
            'wss://proj.fra.production.livekit.cloud/rtc',
        ],
        [
            'connect-src',
            'a catalog map',
            'https://raw.githubusercontent.com/mbround18/vtt-maps/main/a.uvtt',
        ],
        ['connect-src', 'an image embedded in UVTT', 'data:image/png;base64,A'],
        [
            'connect-src',
            'Google Analytics',
            'https://region1.google-analytics.com/g/collect',
        ],
        [
            'script-src',
            'Google Tag Manager',
            'https://www.googletagmanager.com/gtm.js',
        ],
        ['media-src', 'storage audio', 'https://proj.supabase.co/a.mp3'],
        ['media-src', 'a recorded sound', 'blob:https://critnest.com/1'],
        ['media-src', 'the silent unlock clip', 'data:audio/wav;base64,A'],
        ['img-src', 'storage images', 'https://proj.supabase.co/a.webp'],
        ['img-src', 'a Google avatar', 'https://lh3.googleusercontent.com/a'],
        ['img-src', 'a local preview', 'blob:https://critnest.com/1'],
        ['img-src', 'a canvas export', 'data:image/webp;base64,A'],
        ['worker-src', 'a bundled worker', 'blob:https://critnest.com/1'],
        ['frame-src', 'the YouTube player', `${YOUTUBE_NOCOOKIE_HOST}/embed/x`],
        ['script-src', 'the YouTube API', YOUTUBE_IFRAME_API_SRC],
        [
            'script-src',
            'the Pusher fallback',
            'https://js.pusher.com/8.4.0/sockjs.min.js',
        ],
    ])('%s allows %s', (directive, _, url) => {
        expect(allows(policy()[directive], url)).toBe(true);
    });

    it.each([
        ['connect-src', 'https://evil.example/collect'],
        ['connect-src', 'https://raw.githubusercontent.com/evil/x/main/a'],
        ['connect-src', 'https://supabase.co.evil.example/x'],
        ['frame-src', 'https://evil.example/'],
        ['script-src', 'https://evil.example/x.js'],
        ['script-src', 'data:text/javascript,1'],
        ['worker-src', 'https://evil.example/w.js'],
    ])('%s forbids %s', (directive, url) => {
        expect(allows(policy()[directive], url)).toBe(false);
    });

    it('needs neither eval nor WASM in production', () => {
        expect(policy()['script-src'].join(' ')).not.toMatch(/eval/);
    });

    it('falls back to the same origin and reports', () => {
        const d = policy();

        expect(d['default-src']).toEqual(["'self'"]);
        expect(d['connect-src']).toContain("'self'");
        expect(d['object-src']).toEqual(["'none'"]);
        expect(d['base-uri']).toEqual(["'self'"]);
        expect(d['form-action']).toEqual(["'self'"]);
        expect(d['report-uri']).toEqual([csp.CSP_REPORT_PATH]);
        expect(d['report-to']).toEqual([csp.CSP_REPORT_GROUP]);
    });

    it('allows a self-hosted Pusher server only when it is configured', async () => {
        const url = 'wss://soketi.example.com:6001/app/k';

        expect(allows(policy()['connect-src'], url)).toBe(false);

        const own = await load({
            NEXT_PUBLIC_PUSHER_WS_HOST: 'soketi.example.com',
            NEXT_PUBLIC_PUSHER_WS_PORT: '6001',
        });

        expect(allows(policy(own)['connect-src'], url)).toBe(true);
    });
});

describe('inline scripts under the nonce policy', () => {
    it.each([
        ['palette', PALETTE_BOOTSTRAP],
        ['player view', PLAYER_VIEW_BOOTSTRAP],
    ])(
        'the %s bootstrap matches its hash (changed the script? update INLINE_SCRIPT_HASHES)',
        (_, script) => {
            expect(csp.INLINE_SCRIPT_HASHES).toContain(sha256(script));
            expect(directives(csp.nonceCsp('n'))['script-src']).toContain(
                sha256(script)
            );
        }
    );

    it('the static policy has no hashes: they would switch unsafe-inline off', () => {
        const sources = directives(csp.STATIC_REPORT_ONLY_CSP)['script-src'];

        expect(sources).toContain("'unsafe-inline'");
        expect(sources.join(' ')).not.toMatch(/sha256|nonce/);
    });
});

describe('enforcement', () => {
    it('stays off until production reports are clean', () => {
        expect(csp.NONCE_CSP_ENFORCED).toBe(false);
        expect(csp.nonceCsp('n')).not.toContain('frame-ancestors');
    });

    it('has its own switch for the static policy, which keeps the baseline once enforced', () => {
        expect(csp.STATIC_CSP_ENFORCED).toBe(false);
        expect(csp.staticCspHeaderName()).toBe(
            'Content-Security-Policy-Report-Only'
        );
        expect(csp.staticCspHeaderName(true)).toBe('Content-Security-Policy');
        expect(csp.staticCsp(false)).toBe(csp.STATIC_REPORT_ONLY_CSP);

        const enforced = directives(csp.staticCsp(true));

        for (const [name, sources] of Object.entries(
            directives(csp.ENFORCED_CSP)
        ))
            expect(enforced[name]).toEqual(sources);
    });

    // the proxy header replaces the baseline header of next.config on the same response
    it('keeps every baseline directive once the nonce policy is enforced', () => {
        const enforced = directives(csp.nonceCsp('n', true));

        for (const [name, sources] of Object.entries(
            directives(csp.ENFORCED_CSP)
        ))
            expect(enforced[name]).toEqual(sources);
    });
});
