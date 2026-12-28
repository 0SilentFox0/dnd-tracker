// @vitest-environment happy-dom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useHelpOpen, usePublishCampaignNav } from '@/lib/hooks/help';
import type { HelpArticleDef } from '@/lib/onboarding/types';
import type { RailGroup } from '@/lib/utils/campaigns/rail-model';

const article = (open?: HelpArticleDef['open']): HelpArticleDef => ({
    slug: 'a',
    area: 'maps',
    audience: 'all',
    icon: 'maps',
    open,
    sections: [],
});

const NONE: RailGroup[] = [];

const withMaps: RailGroup[] = [
    {
        id: 'extras',
        entries: [
            {
                key: 'itemsMagic',
                items: [{ key: 'maps', href: '/campaigns/c1/dm/maps' }],
            },
        ],
    },
];

const open = (
    target: HelpArticleDef['open'],
    groups?: RailGroup[],
    isDM = true
): string | null =>
    renderHook(() => {
        usePublishCampaignNav({
            campaignId: 'c1',
            groups: groups ?? NONE,
            isDM,
        });

        return useHelpOpen(article(target));
    }).result.current;

afterEach(cleanup);

describe('useHelpOpen', () => {
    it('resolves a rail key to the href of the menu leaf', () => {
        expect(open({ rail: 'maps' }, withMaps)).toBe('/campaigns/c1/dm/maps');
    });

    it('takes the key of the viewer role', () => {
        const rail = { rail: { dm: 'maps', player: 'rule-book' } };

        expect(open(rail, withMaps)).toBe('/campaigns/c1/dm/maps');
        cleanup();
        expect(open(rail, withMaps, false)).toBeNull();
    });

    it('is null when the menu has no such leaf', () => {
        expect(open({ rail: 'maps' })).toBeNull();
    });

    it('takes an href as is, outside a campaign too', () => {
        expect(renderHook(() => useHelpOpen(article({ href: '/settings' })))
            .result.current).toBe('/settings');
    });

    it('is null without an open target', () => {
        expect(open(undefined, withMaps)).toBeNull();
    });
});
