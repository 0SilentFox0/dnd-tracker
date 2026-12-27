// @vitest-environment happy-dom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
    useHelpHref,
    useHelpLink,
    usePublishCampaignNav,
} from '@/lib/hooks/help';
import type { RailGroup } from '@/lib/utils/campaigns/rail-model';

const NONE: RailGroup[] = [];

const inCampaign = <T,>(hook: () => T) =>
    renderHook(() => {
        usePublishCampaignNav({ campaignId: 'c1', groups: NONE, isDM: false });

        return hook();
    }).result.current;

const outside = <T,>(hook: () => T) => renderHook(hook).result.current;

afterEach(cleanup);

describe('useHelpHref', () => {
    it('gives /help addresses outside a campaign', () => {
        expect(outside(() => useHelpHref())).toBe('/help');
        expect(outside(() => useHelpHref('dm-ai'))).toBe('/help/dm-ai');
        expect(outside(() => useHelpHref(undefined, 'a b'))).toBe('/help?q=a%20b');
    });

    it('stays inside the campaign', () => {
        expect(inCampaign(() => useHelpHref())).toBe('/campaigns/c1/help');
        expect(inCampaign(() => useHelpHref('dm-ai'))).toBe(
            '/campaigns/c1/help/dm-ai'
        );
        expect(inCampaign(() => useHelpHref(undefined, 'torch'))).toBe(
            '/campaigns/c1/help?q=torch'
        );
    });

    it('leaves addresses outside the knowledge base alone', () => {
        expect(inCampaign(() => useHelpLink('/settings'))).toBe('/settings');
        expect(inCampaign(() => useHelpLink('/helpers'))).toBe('/helpers');
    });
});
