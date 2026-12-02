import { describe, expect, it } from 'vitest';

import {
    makeEffect,
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { DYNAMIC_STATS,isBakedStat } from '@/lib/utils/abilities/schema/kinds';
import { vocabOwner } from '@/lib/utils/rules/systems/vocab';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { withCharMods } from '@/systems/wfrp/rules/characteristics/char-stats';
import { bonus, value } from '@/systems/wfrp/rules/characteristics/derive';
import {
    DEFAULT_CHARACTERISTICS,
    readCharacteristics,
} from '@/systems/wfrp/rules/characteristics/keys';
import { participantChars } from '@/systems/wfrp/rules/combat/participant';
import type { BattleParticipant } from '@/types/battle';

const chars = (over: Record<string, number>) => ({
    ...DEFAULT_CHARACTERISTICS,
    base: { ...DEFAULT_CHARACTERISTICS.base, ...over },
    advances: { ...DEFAULT_CHARACTERISTICS.advances, s: 0, ag: 0 },
});

const hero = (
    base: Record<string, number>,
    over: Partial<BattleParticipant['battleData']> = {}
): BattleParticipant => {
    const p = makeParticipant({ id: 'w' });

    return {
        ...p,
        abilities: { ...p.abilities, system: slotOf(chars(base)) },
        battleData: { ...p.battleData, ...over },
    };
};

const mod = (stat: string, flat: number) =>
    ({ kind: 'modifyStat', stat, flat }) as never;

describe('wfrp characteristics as stats', () => {
    it('a timed +10 Strength lifts the value and the bonus, then wears off', () => {
        const boosted = hero(
            { s: 35 },
            {
                activeEffects: [
                    makeEffect('e', {
                        duration: 6,
                        abilityEffects: [mod('wfrpS', 10)],
                    }),
                ],
            }
        );

        expect(value(participantChars(boosted), 's')).toBe(45);
        expect(bonus(participantChars(boosted), 's')).toBe(4);

        const plain = hero({ s: 35 });

        expect(value(participantChars(plain), 's')).toBe(35);
        expect(bonus(participantChars(plain), 's')).toBe(3);
    });

    it('a talent adds per rank group', () => {
        const talent = (id: string) =>
            resolved({
                id,
                trigger: { event: 'passive' },
                effects: [mod('wfrpS', 5)],
            } as never);

        const p = hero({ s: 35 });

        const withTalents = {
            ...p,
            battleData: {
                ...p.battleData,
                resolvedAbilities: [talent('a'), talent('b'), talent('c')],
            },
        };

        expect(value(participantChars(withTalents), 's')).toBe(50);
    });

    it('never drops below 1', () => {
        const p = hero(
            { ag: 5 },
            {
                activeEffects: [
                    makeEffect('e', { abilityEffects: [mod('wfrpAg', -10)] }),
                ],
            }
        );

        expect(value(participantChars(p), 'ag')).toBe(1);
    });

    it('without mods returns the plain characteristics', () => {
        const p = hero({ s: 35 });

        const plain = readCharacteristics({
            characteristics: chars({ s: 35 }),
        });

        expect(withCharMods(plain, [p], 'w')).toBe(plain);
        expect(participantChars(p)).toEqual(plain);
    });

    it('registers dynamic stats owned by wfrp', () => {
        expect(DYNAMIC_STATS).toContain('wfrpWs');
        expect(isBakedStat('wfrpWs')).toBe(false);
        expect(vocabOwner('abilityStats', 'wfrpWs')).toBe('wfrp');
    });
});
