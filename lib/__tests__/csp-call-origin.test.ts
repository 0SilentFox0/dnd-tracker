import { afterEach, describe, expect, it, vi } from 'vitest';

async function csp(livekitUrl?: string) {
    if (livekitUrl === undefined) vi.stubEnv('LIVEKIT_URL', '');
    else vi.stubEnv('LIVEKIT_URL', livekitUrl);

    vi.resetModules();

    return (await import('@/lib/security/csp')).STATIC_REPORT_ONLY_CSP;
}

describe('csp call origin', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.resetModules();
    });

    it('allows the project host and the cloud wildcard for livekit.cloud', async () => {
        const value = await csp('wss://proj.livekit.cloud');

        expect(value).toContain('wss://proj.livekit.cloud');
        expect(value).toContain('https://proj.livekit.cloud');
        expect(value).toContain('wss://*.livekit.cloud');
    });

    it('allows only the host for a self-hosted server', async () => {
        const value = await csp('wss://rtc.example.com');

        expect(value).toContain('wss://rtc.example.com');
        expect(value).not.toContain('livekit.cloud');
    });

    it('adds nothing when unset or malformed', async () => {
        expect(await csp()).not.toContain('livekit');
        expect(await csp('not a url')).not.toContain('livekit');
    });
});
