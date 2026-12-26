import { describe, expect, it } from 'vitest';

import { empty, refs, rogue, scores, sorcerer } from './fixtures';

import {
    planChoices,
    type PlanInput,
} from '@/systems/d20/rules/choices/plan';
import type { ChoicesState } from '@/systems/d20/types/choices';
import type { Picks } from '@/types/characters/picks';

const sorc = (level: number, choices?: Picks) => ({
    classId: sorcerer.id,
    level,
    ...(choices && { choices }),
});

const asiPick = (a: string, b: string): Picks => ({
    'ability-score-improvement-4': [
        { id: 'f-asi', picks: { asi: [{ id: a }, { id: b }] } },
    ],
});

const input = (
    before: Partial<ChoicesState>,
    after: Partial<ChoicesState>,
    extra: Partial<PlanInput> = {}
): PlanInput => ({
    before: { ...empty, ...before },
    after: { ...empty, ...after },
    refs,
    classMode: true,
    isDM: true,
    level: 4,
    scores,
    skills: { stealth: true },
    ...extra,
});

const ranger = {
    ...rogue,
    id: 'cls-ranger',
    multiclassProficiencies: {
        armor: [],
        weapons: [],
        skills: { count: 1, from: ['stealth', 'survival'] },
    },
};

const multiclassRefs = {
    ...refs,
    classesById: { ...refs.classesById, [ranger.id]: ranger },
};

const rangerEntry = (choices?: Picks) => ({
    classId: ranger.id,
    level: 1,
    ...(choices && { choices }),
});

const fail = (r: ReturnType<typeof planChoices>) => (r.ok ? null : r.code);

describe('planChoices', () => {
    it('race lineage sets subrace; race picks work without class mode', () => {
        const r = planChoices(
            input(
                {},
                {
                    raceChoices: {
                        'elven-lineage': [{ id: 'wood-elf' }],
                        'keen-senses': [{ id: 'perception' }],
                    },
                },
                { classMode: false, level: 1 }
            )
        );

        expect(r).toMatchObject({ ok: true, subrace: 'Wood Elf', scores: {} });
    });

    it('a lineage not picked names no subrace, a removed one takes its name back', () => {
        const senses = { 'keen-senses': [{ id: 'perception' }] };

        const unpicked = planChoices(
            input({}, { raceChoices: senses }, { classMode: false, level: 1 })
        );

        expect(unpicked).toMatchObject({ ok: true });
        expect(unpicked.ok && unpicked.subrace).toBeUndefined();

        const removed = planChoices(
            input(
                { raceChoices: { 'elven-lineage': [{ id: 'wood-elf' }] } },
                { raceChoices: {} },
                { classMode: false, level: 1 }
            )
        );

        expect(removed).toMatchObject({ ok: true, subrace: null });
    });

    it('ASI: add writes the delta, swap moves it, removal reverts', () => {
        expect(
            planChoices(
                input(
                    { classes: [sorc(4)] },
                    { classes: [sorc(4, asiPick('strength', 'strength'))] }
                )
            )
        ).toMatchObject({ ok: true, scores: { strength: 17 } });
        expect(
            planChoices(
                input(
                    { classes: [sorc(4, asiPick('strength', 'strength'))] },
                    { classes: [sorc(4, asiPick('dexterity', 'dexterity'))] },
                    { scores: { ...scores, strength: 17 } }
                )
            )
        ).toMatchObject({
            ok: true,
            scores: { strength: 15, dexterity: 16 },
        });
        expect(
            planChoices(
                input(
                    { classes: [sorc(4, asiPick('strength', 'strength'))] },
                    { classes: [sorc(4)] },
                    { scores: { ...scores, strength: 17 } }
                )
            )
        ).toMatchObject({ ok: true, scores: { strength: 15 } });
    });

    it('cap 20 on the result; a DM-raised score above the cap does not block other edits', () => {
        expect(
            fail(
                planChoices(
                    input(
                        { classes: [sorc(4)] },
                        { classes: [sorc(4, asiPick('charisma', 'charisma'))] },
                        { scores: { ...scores, charisma: 19 } }
                    )
                )
            )
        ).toBe('ABILITY_SCORE_CAP');
        expect(
            planChoices(
                input(
                    { classes: [sorc(4)] },
                    {
                        classes: [
                            sorc(4, { metamagic: [{ id: 'quickened' }] }),
                        ],
                    },
                    { scores: { ...scores, strength: 22 } }
                )
            ).ok
        ).toBe(true);
    });

    it('closed choice: stored picks may stay, changes are refused', () => {
        const stored = asiPick('strength', 'strength');

        expect(
            planChoices(
                input(
                    { classes: [sorc(3, stored)] },
                    {
                        classes: [
                            sorc(3, {
                                ...stored,
                                metamagic: [{ id: 'quickened' }],
                            }),
                        ],
                    },
                    { level: 3 }
                )
            ).ok
        ).toBe(true);
        expect(
            fail(
                planChoices(
                    input(
                        { classes: [sorc(3, stored)] },
                        {
                            classes: [
                                sorc(3, asiPick('dexterity', 'dexterity')),
                            ],
                        },
                        { level: 3 }
                    )
                )
            )
        ).toBe('CHOICE_LOCKED');
    });

    it('class mode, DM feats, origin feats', () => {
        expect(
            fail(
                planChoices(
                    input(
                        {},
                        { feats: [{ id: 'f-alert', source: 'origin' }] },
                        { classMode: false }
                    )
                )
            )
        ).toBe('CHOICES_NEED_CLASSES');
        expect(
            planChoices(
                input(
                    {},
                    { feats: [{ id: 'f-archery', source: 'dm' }] },
                    { isDM: false }
                )
            )
        ).toMatchObject({ ok: false, status: 403, code: 'DM_FEAT_ONLY_DM' });
        expect(
            fail(
                planChoices(
                    input(
                        {},
                        {
                            feats: [
                                { id: 'f-alert', source: 'origin' },
                                { id: 'f-mi', source: 'origin' },
                            ],
                        }
                    )
                )
            )
        ).toBe('ORIGIN_FEAT_ONLY_ONE');
        expect(
            fail(
                planChoices(
                    input({}, { feats: [{ id: 'f-asi', source: 'origin' }] })
                )
            )
        ).toBe('FEAT_TYPE');
        expect(
            planChoices(
                input(
                    {},
                    { feats: [{ id: 'f-alert', source: 'origin' }] },
                    { isDM: false }
                )
            ).ok
        ).toBe(true);
    });

    it('expertise sees proficiencies from Character.skills and from skill picks', () => {
        const rogueAt1 = (choices: Picks) => ({
            classId: rogue.id,
            level: 1,
            choices,
        });

        expect(
            planChoices(
                input(
                    {},
                    {
                        classes: [
                            rogueAt1({ 'expertise-1': [{ id: 'stealth' }] }),
                        ],
                    },
                    { level: 1 }
                )
            ).ok
        ).toBe(true);
        expect(
            fail(
                planChoices(
                    input(
                        {},
                        {
                            classes: [
                                rogueAt1({
                                    'expertise-1': [{ id: 'perception' }],
                                }),
                            ],
                        },
                        { level: 1 }
                    )
                )
            )
        ).toBe('EXPERTISE_NEEDS_PROFICIENCY');
        expect(
            planChoices(
                input(
                    {},
                    {
                        raceChoices: { 'keen-senses': [{ id: 'perception' }] },
                        classes: [
                            rogueAt1({ 'expertise-1': [{ id: 'perception' }] }),
                        ],
                    },
                    { level: 1 }
                )
            ).ok
        ).toBe(true);
    });

    it('a non-repeatable feat taken twice is refused; repeatable twice is fine', () => {
        const twice = (featId: string): Picks => ({
            'ability-score-improvement-4': [{ id: featId }],
        });

        expect(
            fail(
                planChoices(
                    input(
                        {},
                        {
                            classes: [sorc(4, twice('f-grappler'))],
                            feats: [{ id: 'f-grappler', source: 'dm' }],
                        }
                    )
                )
            )
        ).toBe('FEAT_NOT_REPEATABLE');
        expect(
            planChoices(
                input(
                    {},
                    {
                        classes: [sorc(4, twice('f-mi'))],
                        feats: [{ id: 'f-mi', source: 'origin' }],
                    }
                )
            ).ok
        ).toBe(true);
    });

    it('multiclass skill grant: only on a non-first class, from its list, within count', () => {
        const run = (classes: ChoicesState['classes']) =>
            planChoices(input({}, { classes }, { refs: multiclassRefs }));

        expect(
            run([
                sorc(4),
                rangerEntry({ 'multiclass-skills': [{ id: 'survival' }] }),
            ]).ok
        ).toBe(true);
        expect(
            fail(
                run([
                    sorc(4),
                    rangerEntry({ 'multiclass-skills': [{ id: 'arcana' }] }),
                ])
            )
        ).toBe('SKILL_NOT_ALLOWED');
        expect(
            fail(
                run([
                    sorc(4),
                    rangerEntry({
                        'multiclass-skills': [
                            { id: 'stealth' },
                            { id: 'survival' },
                        ],
                    }),
                ])
            )
        ).toBe('CHOICE_COUNT');
        expect(
            fail(
                run([
                    rangerEntry({ 'multiclass-skills': [{ id: 'survival' }] }),
                ])
            )
        ).toBe('CHOICE_UNKNOWN');
    });
});

describe('planChoices requireComplete', () => {
    const complete = {
        raceChoices: {
            'elven-lineage': [{ id: 'drow' }],
            'keen-senses': [{ id: 'insight' }],
        },
    };

    it('shortfall is rejected with 422 CHOICE_INCOMPLETE', () => {
        const res = planChoices(
            input(
                {},
                { raceChoices: { 'elven-lineage': [{ id: 'drow' }] } },
                { classMode: false, level: 1, requireComplete: true }
            )
        );

        expect(res).toMatchObject({
            ok: false,
            status: 422,
            code: 'CHOICE_INCOMPLETE',
        });
    });

    it('without the flag the same shortfall passes (DM and level-up)', () => {
        expect(
            planChoices(
                input(
                    {},
                    { raceChoices: { 'elven-lineage': [{ id: 'drow' }] } },
                    { classMode: false, level: 1 }
                )
            ).ok
        ).toBe(true);
    });

    it('a complete set passes with the flag', () => {
        expect(
            planChoices(
                input({}, complete, {
                    classMode: false,
                    level: 1,
                    requireComplete: true,
                })
            ).ok
        ).toBe(true);
    });
});
