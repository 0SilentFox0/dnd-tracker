import { readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { isProtectedPath, PROTECTED_SEGMENTS } from '../protected-paths';

const AUTH_PAGES = ['forgot-password', 'reset-password', 'sign-in', 'sign-up'];

const SELF_CHECKED = ['.well-known', 'api', 'auth'];

/** First URL segment of every page and route handler under `app`, route groups skipped. */
function routedSegments(): string[] {
    const segments = readdirSync(path.resolve('app'), {
        recursive: true,
        encoding: 'utf8',
    })
        .filter((f) => /(^|[\\/])(page|route)\.tsx?$/.test(f))
        .map(
            (f) =>
                f
                    .split(/[\\/]/)
                    .slice(0, -1)
                    .find((s) => !/^\(.*\)$/.test(s)) ?? ''
        );

    return [...new Set(segments)].sort();
}

describe('protected paths', () => {
    it('covers every routed segment that is not public', () => {
        expect(
            [
                ...PROTECTED_SEGMENTS,
                ...AUTH_PAGES,
                ...SELF_CHECKED,
                '[...missing]',
            ].sort()
        ).toEqual(routedSegments());
    });

    it('covers nested pages but not unknown URLs', () => {
        for (const p of ['/', '/campaigns', '/campaigns/c1/dm', '/join/AB3'])
            expect(isProtectedPath(p), p).toBe(true);

        for (const p of ['/pricing', '/uk/sign-up', '/campaignsx'])
            expect(isProtectedPath(p), p).toBe(false);
    });

    it('is not bypassed by encoding or case', () => {
        for (const p of ['/%63ampaigns/c1', '/Campaigns', '/%E0%A4%A'])
            expect(isProtectedPath(p), p).toBe(true);
    });
});
