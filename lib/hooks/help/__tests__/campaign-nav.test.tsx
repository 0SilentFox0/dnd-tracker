// @vitest-environment happy-dom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useCampaignNav, usePublishCampaignNav } from '@/lib/hooks/help';
import type { RailGroup } from '@/lib/utils/campaigns/rail-model';

const groupsOf = (id: string): RailGroup[] => [
    {
        id: 'game',
        entries: [{ key: 'overview', href: `/campaigns/${id}` }],
    },
];

const publish = (groups: RailGroup[], isDM: boolean) =>
    renderHook(() =>
        usePublishCampaignNav({ campaignId: 'c1', groups, isDM })
    );

const read = () => renderHook(() => useCampaignNav());

afterEach(cleanup);

describe('campaign nav', () => {
    it('is published while mounted and null after unmount', () => {
        const groups = groupsOf('a');

        const reader = read();

        const publisher = publish(groups, true);

        expect(reader.result.current).toEqual({ campaignId: 'c1', groups, isDM: true });

        publisher.unmount();

        expect(reader.result.current).toBeNull();
    });

    it('keeps the newer value when the older publisher unmounts', () => {
        const reader = read();

        const older = publish(groupsOf('a'), true);

        const groups = groupsOf('b');

        publish(groups, false);

        older.unmount();

        expect(reader.result.current).toEqual({ campaignId: 'c1', groups, isDM: false });
    });
});
