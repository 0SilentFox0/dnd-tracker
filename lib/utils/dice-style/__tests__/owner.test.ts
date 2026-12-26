import { describe, expect, it } from 'vitest';

import { CLASSIC_DICE_STYLE } from '@/lib/constants/media/dice-style';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { diceOwnerResolver } from '@/lib/utils/dice-style';
import type { BattleParticipant } from '@/types/battle';
import type { CampaignDiceStyles, DiceStyle } from '@/types/media/dice-style';

const style = (ink: string): DiceStyle => ({ ...CLASSIC_DICE_STYLE, ink });

const styles: CampaignDiceStyles = {
    dmUserId: 'dm1',
    styles: { dm1: style('#111111'), p1: style('#222222') },
};

const part = (id: string, controlledBy: string): BattleParticipant => {
    const p = createMockParticipant();

    return { ...p, basicInfo: { ...p.basicInfo, id, controlledBy } };
};

const resolve = diceOwnerResolver(
    [part('u', 'dm'), part('h', 'p1'), part('own', 'dm1')],
    styles
);

describe('diceOwnerResolver', () => {
    it('maps DM units, players and the DM own characters', () => {
        expect(resolve('u')).toBe(styles.styles.dm1);
        expect(resolve('h')).toBe(styles.styles.p1);
        expect(resolve('own')).toBe(styles.styles.dm1);
    });

    it('returns undefined for unknown ids or missing styles', () => {
        expect(resolve('gone')).toBeUndefined();
        expect(
            diceOwnerResolver([part('h', 'p1')], null)('h')
        ).toBeUndefined();
    });
});
