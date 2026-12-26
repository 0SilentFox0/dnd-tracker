import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    initialSpellFlow,
    spellFlow,
    type SpellFlowAction,
    type SpellFlowState,
    spellPayload,
    type SpellPick,
} from '@/lib/utils/battle/flows';
import { buildSpellPick } from '@/lib/utils/battle/flows/spell/pick';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BookSpell } from '@/types/content/spells';

const run = (...a: SpellFlowAction[]) =>
    a.reduce<SpellFlowState>(spellFlow, initialSpellFlow);

const pick: SpellPick = {
    spellId: 'tk',
    level: 5,
    targetMode: 'single',
    needsSaves: false,
    diceSlots: [],
    destination: { feet: 30 },
};

describe('creature-targeted destination', () => {
    it('picking a target waits for the cell, which goes into the payload', () => {
        const picked = run(
            { type: 'OPEN', casterId: 'h', level: 5 },
            { type: 'PICK', pick },
            { type: 'TO_TARGETS' },
            { type: 'PICK_TARGET', id: 'e' }
        );

        expect(picked.step).toBe('targets');
        expect(spellFlow(picked, { type: 'CONFIRM_TARGETS' }).step).toBe(
            'targets'
        );

        const done = [
            { type: 'SET_CELL', cell: { x: 4, y: 1 } },
            { type: 'CONFIRM_TARGETS' },
        ].reduce(spellFlow as never, picked) as SpellFlowState;

        expect(done.step).toBe('summary');
        expect(spellPayload(done)).toMatchObject({
            targetIds: ['e'],
            targetCell: { x: 4, y: 1 },
        });
    });

    it('re-picking the target clears the chosen cell', () => {
        const s = run(
            { type: 'OPEN', casterId: 'h', level: 5 },
            { type: 'PICK', pick },
            { type: 'TO_TARGETS' },
            { type: 'PICK_TARGET', id: 'e' },
            { type: 'SET_CELL', cell: { x: 4, y: 1 } },
            { type: 'TOGGLE_TARGET', id: 'f' }
        );

        expect(s.cell).toBeUndefined();
    });

    const spell = (effects: unknown, targeting: unknown) =>
        ({
            id: 's',
            level: 5,
            targeting,
            spellEffects: effects,
        }) as unknown as BookSpell;

    const telekinesis = spell(
        [{ kind: 'push', feet: 30, from: 'caster', mode: 'toCell' }],
        { kind: 'enemy', range: 60 }
    );

    const mage = makeParticipant({ id: 'h' });

    const onMap = {
        ...mage,
        battleData: { ...mage.battleData, position: { x: 1, y: 1 } },
    };

    const map = { cols: 9, rows: 9, background: null, opacity: 0.3 };

    it.each([
        ['on the map', onMap, map, { feet: 30 }],
        ['a battle without a map', mage, null, undefined],
        ['a caster off the map', mage, map, undefined],
    ])('a toCell push asks for a cell only where one can be chosen: %s', (_n, who, m, expected) => {
        const push = buildSpellPick([who], who, telekinesis, DEFAULT_RULES, m);

        expect(push.destination).toEqual(expected);
    });

    it('without a map the picked target is enough to go on', () => {
        const s = run(
            { type: 'OPEN', casterId: 'h', level: 5 },
            {
                type: 'PICK',
                pick: buildSpellPick([mage], mage, telekinesis, DEFAULT_RULES),
            },
            { type: 'TO_TARGETS' },
            { type: 'PICK_TARGET', id: 'e' }
        );

        expect(s.step).not.toBe('targets');
        expect(spellPayload(s)).not.toHaveProperty('targetCell');
    });

    it('buildSpellPick sets passenger for a passenger teleport', () => {
        const door = buildSpellPick(
            [],
            null,
            spell([{ kind: 'teleportSelf', feet: 500, passenger: true }], {
                kind: 'self',
            }),
            DEFAULT_RULES
        );

        expect(door.passenger).toBe(true);
        expect(door.destination).toBeUndefined();
    });

    it('passenger id enters the payload only for passenger picks', () => {
        const withPassenger = run(
            { type: 'OPEN', casterId: 'h', level: 4 },
            { type: 'PICK', pick: { ...pick, destination: undefined, passenger: true } },
            { type: 'SET_PASSENGER', id: 'b' }
        );

        expect(spellPayload(withPassenger)).toMatchObject({ passengerId: 'b' });
        expect(
            spellPayload(spellFlow(run({ type: 'PICK', pick }), { type: 'SET_PASSENGER', id: 'b' }))
        ).not.toHaveProperty('passengerId');
    });
});
