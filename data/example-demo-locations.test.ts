import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
    DEMO_LOCATION_KEYS,
    DEMO_LOCATION_PAGES,
} from './example-demo-locations';

import { updateLocationPageSchema } from '@/lib/server/world/location-page-schema';

describe('demo location pages', () => {
    it.each(DEMO_LOCATION_KEYS)('%s: valid page with a banner file', (key) => {
        const { bannerUrl, kind, lore, facts } = DEMO_LOCATION_PAGES[key];

        expect(
            updateLocationPageSchema.safeParse({
                expectedVersion: 1,
                kind,
                lore,
                facts,
            }).success
        ).toBe(true);
        expect(existsSync(join(process.cwd(), 'public', bannerUrl))).toBe(true);
        expect(JSON.stringify(lore).length).toBeGreaterThan(400);
    });
});
