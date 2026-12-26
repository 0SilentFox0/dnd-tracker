import { describe, expect, it } from 'vitest';

import { memberOptions } from '../member-options';

import { CampaignRole } from '@/lib/constants/campaign/campaigns';

describe('memberOptions', () => {
    const gm = {
        id: 'dm',
        displayName: 'Olha',
        email: 'o@x.io',
        role: CampaignRole.DM,
    };

    const player = (id: string, displayName: string, email?: string) => ({
        id,
        displayName,
        email,
        role: CampaignRole.PLAYER,
    });

    it('keeps the players in their order and puts the marked DM last', () => {
        expect(
            memberOptions([gm, player('b', 'Borys'), player('a', 'Anna')])
        ).toEqual([
            { value: 'b', label: 'Borys' },
            { value: 'a', label: 'Anna' },
            { value: 'dm', label: 'Olha (o@x.io) · DM' },
        ]);
    });

    it('tells two players with one name apart by the email', () => {
        expect(
            memberOptions([
                player('a', 'Anna', 'a@x.io'),
                player('b', 'Anna', 'b@x.io'),
            ]).map((o) => o.label)
        ).toEqual(['Anna (a@x.io)', 'Anna (b@x.io)']);
    });

    it('still offers the DM of a campaign without players', () => {
        expect(memberOptions([gm]).map((o) => o.value)).toEqual(['dm']);
    });
});
