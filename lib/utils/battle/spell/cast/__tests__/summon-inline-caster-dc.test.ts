import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { inlineSummonRequests } from '@/lib/utils/battle/spell/cast/summon-inline';
import { resolveSummonScaling } from '@/lib/utils/battle/summon/scaling';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';

const hand = {
    kind: 'summonInline',
    name: 'Hand',
    size: 'large',
    ac: 20,
    hp: 40,
    count: 1,
    duration: { rounds: 10 },
    abilities: [
        {
            id: 'push',
            name: 'Push',
            trigger: { event: 'bonusAction' },
            save: { ability: 'strength', dc: 15 },
            effects: [{ kind: 'note', text: 'x' }],
        },
    ],
} as unknown as SpellEffect;

describe('inline summon abilities use the caster spell DC', () => {
    it('replaces the authored save DC with the cast DC', () => {
        const [req] = inlineSummonRequests({
            effects: [hand],
            caster: makeParticipant({ id: 'c' }),
            rules: DEFAULT_RULES,
            spell: { id: 'h', name: 'Hand', level: 5 },
            castLevel: 5,
            saveDc: 18,
            round: 1,
            castId: 'x',
        });

        expect(req.inline?.abilities?.[0].save?.dc).toBe(18);
    });

    it('keeps the authored DC when the cast has none', () => {
        const [req] = inlineSummonRequests({
            effects: [hand],
            caster: makeParticipant({ id: 'c' }),
            rules: DEFAULT_RULES,
            spell: { id: 'h', name: 'Hand', level: 5 },
            castLevel: 5,
            saveDc: undefined,
            round: 1,
            castId: 'x',
        });

        expect(req.inline?.abilities?.[0].save?.dc).toBe(15);
    });
});

describe('summon scaling casterMaxHp', () => {
    it('reads the caster max HP', () => {
        const out = resolveSummonScaling(
            { hp: 'casterMaxHp' },
            {
                caster: makeParticipant({ id: 'c', hp: 52, maxHp: 52 }),
                slotLevel: 5,
                spellLevel: 5,
                spellDc: 15,
                spellAttack: 7,
            }
        );

        expect(out.hp).toBe(52);
    });
});
