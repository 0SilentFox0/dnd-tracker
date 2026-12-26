import { gunzipSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { importCampaign } from '@/lib/api/templates';
import type { CampaignBundle } from '@/types/campaign/campaigns';

const fetchMock = vi.fn<typeof fetch>(async () => new Response('{}'));

const sent = async (credits: string) => {
    vi.stubGlobal('fetch', fetchMock);
    await importCampaign({
        name: 'n',
        bundle: { credits } as unknown as CampaignBundle,
    });

    const init = fetchMock.mock.lastCall![1]!;

    return {
        type: new Headers(init.headers).get('content-type'),
        bytes: new Uint8Array(await new Response(init.body).arrayBuffer()),
    };
};

describe('importCampaign', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('compresses a large bundle so it fits the platform body limit', async () => {
        const credits = 'x'.repeat(6 * 1024 * 1024);

        const { type, bytes } = await sent(credits);

        expect(type).toBe('application/gzip');
        expect(bytes.byteLength).toBeLessThan(4 * 1024 * 1024);
        expect(JSON.parse(gunzipSync(bytes).toString()).bundle.credits).toBe(
            credits
        );
    });

    it('sends a small bundle as JSON', async () => {
        expect((await sent('x')).type).toBe('application/json');
    });
});
