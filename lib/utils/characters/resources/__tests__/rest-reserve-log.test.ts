import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { makeParticipant, resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { describeCharacterLog } from '@/lib/utils/characters/resources/describe-log';
import { restAbilityOutcome } from '@/lib/utils/characters/resources/rest-abilities';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { CastLayer } from '@/types/battle/cast-layer';

const hero = (pay: CastLayer['pay']) => {
    const p = makeParticipant({ id: 'a' });

    return {
        participant: {
            ...p,
            spellcasting: {
                ...p.spellcasting,
                layer: {
                    pay,
                    prices: Array(9).fill(2),
                    healthPrices: Array(9).fill(2),
                    shortfall: 'refuse' as const,
                    top: 1,
                    raise: false,
                },
            },
            battleData: {
                ...p.battleData,
                resolvedAbilities: [
                    resolved({
                        name: 'Rest',
                        trigger: { event: 'rest', kind: 'any' },
                        effects: [{ kind: 'restoreSpellSlot', count: 1 }],
                    }),
                ],
            },
        },
        resources: {
            charges: {
                'pool:magic:mana': { used: 4, rest: 'long' as const },
            },
        },
        maxHp: 20,
    };
};

const gainsOf = (pay: CastLayer['pay']) =>
    restAbilityOutcome({
        kind: 'short',
        party: [hero(pay)],
        rng: () => 0,
        rules: DEFAULT_RULES,
    }).gains;

describe('a rest ability of a hero who pays another way', () => {
    it('gives mana back under its own words, not as a slot', () => {
        const gains = gainsOf('mana');

        expect(gains).toEqual([
            expect.objectContaining({ reserve: true }),
        ]);
        expect(
            describeCharacterLog(
                { kind: 'short_rest', data: { restAbilities: gains } },
                DEFAULT_RULES
            )
        ).toMatchObject({
            key: 'rest.log.restAbilityMagic',
            params: { slots: 0, reserve: 1, idle: 'no' },
        });
    });

    it.each(['scale', 'health', 'none'] as const)(
        'says it did nothing under %s, naming no scale',
        (pay) => {
            const gains = gainsOf(pay);

            expect(gains).toEqual([
                expect.objectContaining({ ability: 'Rest', noEffect: true }),
            ]);
        }
    );
});
