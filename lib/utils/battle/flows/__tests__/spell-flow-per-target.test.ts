import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    buildSpellPick,
    choiceMissing,
    initialSpellFlow,
    spellFlow,
    spellPayload,
} from '@/lib/utils/battle/flows/spell/flow';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BookSpell } from '@/types/content/spells';

const make = (perTarget: boolean) =>
    ({
        id: 's1',
        name: 'Polymorph',
        level: 4,
        cost: 'action',
        dice: 0,
        targeting: { kind: 'area', maxTargets: 3 },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'transform',
                options: ['a', 'b'],
                ...(perTarget && { perTarget: true }),
                revertAtZero: true,
                duration: { rounds: 10 },
            },
        ],
    }) as unknown as BookSpell;

const caster = makeParticipant({ id: 'c' });

const start = (perTarget: boolean) => {
    let s = spellFlow(
        { ...initialSpellFlow, step: 'book', casterId: 'c' },
        {
            type: 'PICK',
            pick: buildSpellPick([caster], caster, make(perTarget), DEFAULT_RULES),
        }
    );

    s = spellFlow(s, { type: 'TOGGLE_TARGET', id: 't1' });

    return spellFlow(s, { type: 'TOGGLE_TARGET', id: 't2' });
};

describe('per-target form picker', () => {
    it('is missing until every target has a form, and the payload carries pickedIds', () => {
        let s = start(true);

        expect(choiceMissing(s)).toBe(true);

        s = spellFlow(s, { type: 'PICK_FOR', targetId: 't1', id: 'a' });
        expect(choiceMissing(s)).toBe(true);

        s = spellFlow(s, { type: 'PICK_FOR', targetId: 't2', id: 'b' });
        expect(choiceMissing(s)).toBe(false);

        const payload = spellPayload(s);

        expect(payload.pickedIds).toEqual({ t1: 'a', t2: 'b' });
        expect(payload).not.toHaveProperty('pickedId');
    });

    it('dropping a target clears its pick', () => {
        let s = start(true);

        s = spellFlow(s, { type: 'PICK_FOR', targetId: 't1', id: 'a' });
        s = spellFlow(s, { type: 'PICK_FOR', targetId: 't2', id: 'b' });
        s = spellFlow(s, { type: 'TOGGLE_TARGET', id: 't2' });

        expect(s.pickedIds).toEqual({ t1: 'a' });
        expect(choiceMissing(s)).toBe(false);
    });

    it('without perTarget the single pickedId behaviour stays', () => {
        let s = start(false);

        expect(choiceMissing(s)).toBe(true);

        s = spellFlow(s, { type: 'SET_PICKED', id: 'a' });

        expect(choiceMissing(s)).toBe(false);
        expect(spellPayload(s).pickedId).toBe('a');
        expect(spellPayload(s)).not.toHaveProperty('pickedIds');
    });
});
