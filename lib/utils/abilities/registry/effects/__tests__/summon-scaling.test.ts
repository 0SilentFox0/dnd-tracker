import { describe, expect, it } from 'vitest';

import { applySummon } from '../summon';

import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { AbilityEvent } from '@/types/abilities';

const run = (event: Partial<AbilityEvent>) => {
    const owner = makeParticipant({ id: 'c', level: 5 });

    const r = applySummon({
        participants: [owner],
        ability: resolved({
            trigger: { event: 'spellCast', phase: 'after', role: 'caster' },
            effects: [],
        }),
        effectIndex: 0,
        ownerId: 'c',
        effect: {
            kind: 'summon',
            unitId: 'u',
            scaling: { hp: '10 * slotLevel', ac: 'spellDc' },
        },
        targetIds: [],
        event: {
            type: 'spellCast',
            actorId: 'c',
            targetIds: [],
            spellId: 's',
            ...event,
        } as AbilityEvent,
        ctx: { round: 1, rng: seq(0), rules: DEFAULT_RULES },
    });

    return r.summons?.[0].scaling;
};

describe('library summon scaling', () => {
    it('slotLevel falls back to the spell level when no cast level was sent', () => {
        expect(run({ level: 3 })?.hp).toBe(30);
        expect(run({ level: 3, castLevel: 5 })?.hp).toBe(50);
    });

    it('spellDc comes from the rule system, not the stored column', () => {
        expect(run({ level: 1 })?.ac).toBeGreaterThanOrEqual(8);
    });
});
