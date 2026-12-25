import { describe, expect, it } from 'vitest';

import {
    initialSpellFlow,
    reaimDue,
    spellFlow,
    type SpellFlowAction,
    type SpellFlowState,
    spellPayload,
    type SpellPick,
} from '@/lib/utils/battle/flows';

const run = (s: SpellFlowState, ...a: SpellFlowAction[]) =>
    a.reduce<SpellFlowState>(spellFlow, s);

const bolt: SpellPick = {
    spellId: 'bolt',
    level: 0,
    targetMode: 'single',
    needsSaves: false,
    castTest: true,
    diceSlots: [],
    range: 30,
    reach: { targets: 1, range: 30 },
};

const two: SpellPick = {
    ...bolt,
    targetMode: 'multi',
    maxTargets: 2,
    reach: { targets: 2, range: 30 },
};

const far: SpellPick = {
    ...bolt,
    range: 60,
    reach: { targets: 1, range: 60 },
};

const area = (size: number, range = 30): SpellPick => ({
    ...bolt,
    targetMode: 'template',
    template: { shape: 'circle', size },
    range,
    reach: { targets: 1, range, size },
});

const blast = area(10);

const wide = area(20);

const SYS = { key: 'x', data: { more: 1 } };

const declare = (
    pick: SpellPick,
    unreached?: string[]
): SpellFlowAction => ({
    type: 'SET_CAST_SYSTEM',
    value: SYS,
    pick,
    ...(unreached && { unreached }),
});

const ROLL: SpellFlowAction = { type: 'SET_CAST_ROLL', roll: 5 };

const NEXT: SpellFlowAction = { type: 'TO_SUMMARY' };

const CONFIRM: SpellFlowAction = { type: 'CONFIRM_TARGETS' };

const chosen = (pick: SpellPick) =>
    run(
        initialSpellFlow,
        { type: 'OPEN', casterId: 'me', level: 0 },
        { type: 'PICK', pick },
        { type: 'TO_TARGETS' }
    );

const rolls = () => run(chosen(bolt), { type: 'PICK_TARGET', id: 'gob' });

const aimedBlast = () =>
    run(
        chosen(blast),
        { type: 'SET_AIM', aim: { x: 2, y: 2 }, targetIds: ['gob'] },
        CONFIRM
    );

describe('a declared extension of the aim', () => {
    it('more targets: the aim is asked for again, both are sent', () => {
        const asked = run(rolls(), declare(two), ROLL, NEXT);

        expect(asked).toMatchObject({ step: 'targets', targetIds: ['gob'] });

        const both = run(asked, { type: 'PICK_TARGET', id: 'orc' }, CONFIRM);

        expect(both).toMatchObject({
            step: 'summary',
            targetIds: ['gob', 'orc'],
        });
        expect(spellPayload(both)).toMatchObject({
            targetIds: ['gob', 'orc'],
            castRoll: 5,
            system: SYS,
        });
    });

    it('fewer than declared is the choice of the caster and is not asked twice', () => {
        const one = run(rolls(), declare(two), ROLL, NEXT, CONFIRM);

        expect(one).toMatchObject({ step: 'summary', targetIds: ['gob'] });
        expect(run(one, { type: 'BACK' }, NEXT).step).toBe('summary');
    });

    it('taken back before the summary: nothing is asked', () => {
        const s = run(rolls(), declare(two), declare(bolt), ROLL);

        expect(reaimDue(s)).toBe(false);
        expect(run(s, NEXT).step).toBe('summary');
    });

    it('taken back after two were chosen: the first stays', () => {
        const s = run(
            rolls(),
            declare(two),
            ROLL,
            NEXT,
            { type: 'PICK_TARGET', id: 'orc' },
            CONFIRM,
            { type: 'BACK' },
            declare(bolt)
        );

        expect(s.targetIds).toEqual(['gob']);
        expect(run(s, ROLL, NEXT).step).toBe('summary');
    });

    it('declared before the aim: the aim asks once', () => {
        const s = run(
            initialSpellFlow,
            { type: 'OPEN', casterId: 'me', level: 0 },
            { type: 'PICK', pick: bolt },
            declare(two),
            { type: 'TO_TARGETS' },
            { type: 'PICK_TARGET', id: 'gob' }
        );

        expect(s.step).toBe('targets');

        const done = run(
            s,
            { type: 'PICK_TARGET', id: 'orc' },
            CONFIRM,
            ROLL,
            NEXT
        );

        expect(done).toMatchObject({
            step: 'summary',
            targetIds: ['gob', 'orc'],
        });
    });

    it('a longer range: another target may be taken or the first one kept', () => {
        const asked = run(rolls(), declare(far), ROLL, NEXT);

        expect(asked).toMatchObject({ step: 'targets', targetIds: ['gob'] });
        expect(run(asked, CONFIRM)).toMatchObject({
            step: 'summary',
            targetIds: ['gob'],
        });
        expect(run(asked, { type: 'PICK_TARGET', id: 'orc' })).toMatchObject({
            step: 'summary',
            targetIds: ['orc'],
        });
    });

    it('a target the shorter range has lost is let go and asked for', () => {
        const s = run(
            rolls(),
            declare(far),
            ROLL,
            NEXT,
            { type: 'PICK_TARGET', id: 'orc' },
            { type: 'BACK' },
            declare(bolt, ['orc']),
            ROLL
        );

        expect(s.targetIds).toEqual([]);
        expect(run(s, NEXT).step).toBe('targets');
        expect(run(s, NEXT, CONFIRM).step).toBe('targets');
    });

    it.each([
        ['wider', wide],
        ['farther', area(10, 60)],
        ['nearer', area(10, 5)],
    ])('an area grown %s wants its point again', (_name, pick) => {
        const asked = run(aimedBlast(), declare(pick), ROLL, NEXT);

        expect(asked.step).toBe('targets');
        expect(
            run(
                asked,
                { type: 'SET_AIM', aim: { x: 4, y: 4 }, targetIds: [] },
                CONFIRM
            )
        ).toMatchObject({ step: 'summary', aim: { x: 4, y: 4 } });
    });

    it('an area with the same reach is not asked for again', () => {
        const s = run(
            aimedBlast(),
            declare(area(10)),
            ROLL,
            NEXT
        );

        expect(s.step).toBe('summary');
    });

    it.each([
        ['none', { ...two, targetMode: 'none' }],
        ['all', { ...two, targetMode: 'all' }],
        [
            'emanation',
            { ...wide, template: { shape: 'emanation', size: 20 } },
        ],
    ] as [string, SpellPick][])(
        'a spell that is not aimed asks for nothing: %s',
        (_name, pick) => {
            const s = run(chosen({ ...pick, reach: bolt.reach }), declare(pick));

            expect(s.step).toBe('rolls');
            expect(run(s, ROLL, NEXT).step).toBe('summary');
        }
    );

    it('back from the second aim returns to the rolls', () => {
        const s = run(rolls(), declare(two), ROLL, NEXT, { type: 'BACK' });

        expect(s.step).toBe('rolls');
        expect(reaimDue(s)).toBe(true);
    });

    it('back to the first aim still leads to the rolls', () => {
        const s = run(rolls(), ROLL, { type: 'BACK' });

        expect(s.step).toBe('targets');
        expect(run(s, { type: 'BACK' }).step).toBe('spell');
        expect(run(s, { type: 'PICK_TARGET', id: 'orc' }).step).toBe('rolls');
    });

    it('a push chooses its target anew', () => {
        const push = { ...bolt, destination: { feet: 10 } };

        const s = run(
            chosen(push),
            { type: 'TOGGLE_TARGET', id: 'gob' },
            { type: 'SET_CELL', cell: { x: 1, y: 1 } },
            CONFIRM,
            declare({ ...far, destination: { feet: 10 } }),
            ROLL,
            NEXT
        );

        expect(s).toMatchObject({ step: 'targets', targetIds: [] });
    });

    it('a new spell forgets what the old one was aimed with', () => {
        const s = run(rolls(), declare(two), { type: 'PICK', pick: bolt });

        expect(s.aimed).toBeUndefined();
        expect(s.castSystem).toBeUndefined();
    });
});
