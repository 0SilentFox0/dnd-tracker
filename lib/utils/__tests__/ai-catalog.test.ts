import { describe, expect, it } from 'vitest';

import { aiCatalog } from '@/lib/utils/ai-catalog';

// pattern and keys from ards-project/ard-spec spec/schemas/ai-catalog.schema.json
const URN =
    /^urn:air:[a-zA-Z0-9.-]+:(?:[a-zA-Z0-9._~!$&'()*+,;=@/-]|%[0-9a-fA-F]{2})+(:(?:[a-zA-Z0-9._~!$&'()*+,;=@/-]|%[0-9a-fA-F]{2})+)?$/;

describe('aiCatalog', () => {
    const catalog = aiCatalog('https://www.critnest.com');

    it('has only schema keys at the top level and in host', () => {
        expect(Object.keys(catalog).sort()).toEqual(
            ['entries', 'host', 'specVersion'].sort()
        );
        expect(catalog.specVersion).toBe('1.0');
        expect(catalog.host.displayName).toBeTruthy();
        for (const key of Object.keys(catalog.host))
            expect([
                'displayName',
                'identifier',
                'documentationUrl',
                'logoUrl',
                'trustManifest',
            ]).toContain(key);
    });

    it('every entry is a valid catalog entry', () => {
        expect(catalog.entries.length).toBeGreaterThan(0);
        for (const entry of catalog.entries) {
            expect(entry.identifier).toMatch(URN);
            expect(entry.displayName).toBeTruthy();
            expect(entry.type).toMatch(/^application\/.+\+json$/);
            expect('url' in entry !== 'data' in entry).toBe(true);
            expect(entry.representativeQueries.length).toBeGreaterThanOrEqual(
                2
            );
            expect(entry.representativeQueries.length).toBeLessThanOrEqual(5);
        }
    });

    it('anchors identifiers and the MCP endpoint to the site', () => {
        const [mcp] = catalog.entries;

        expect(mcp.identifier).toBe('urn:air:critnest.com:server/campaign-mcp');
        expect(mcp.data.remotes[0].url).toBe(
            'https://www.critnest.com/api/mcp'
        );
    });
});
