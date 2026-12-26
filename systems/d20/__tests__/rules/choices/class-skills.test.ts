import { describe, expect, it } from 'vitest';

import { elf, rogue } from './fixtures';

import {
    SKILL_KEYS,
    type SkillKey,
} from '@/lib/utils/rules/systems/skill-keys';
import {
    classSkillChoice,
    classSkillIssues,
    pickedSkillIssues,
    skillIdsInPicks,
    storedClassSkills,
    withClassSkills,
} from '@/systems/d20/rules/choices/sources/class-skills';
import type { ChoicesState } from '@/systems/d20/types/choices';
import type { GameClassData } from '@/systems/d20/types/classes';

const cls = {
    skillChoices: { count: 2, from: ['athletics', 'perception', 'survival'] },
};

describe('classSkillIssues', () => {
    it('accepts picks from the class list within count', () => {
        expect(
            classSkillIssues({
                skills: { athletics: true, perception: true },
                cls,
                otherSources: [],
            })
        ).toEqual([]);
    });

    it('lets a manual level on a skill outside the list through', () => {
        expect(
            classSkillIssues({
                skills: { arcana: 1, stealth: 2, history: 0.5 },
                cls,
                otherSources: [],
            })
        ).toEqual([]);
    });

    it('does not count expertise on a listed skill against the count', () => {
        expect(
            classSkillIssues({
                skills: { athletics: 1, perception: 1, survival: 2 },
                cls,
                otherSources: [],
            })
        ).toEqual([]);
    });

    it('rejects more than count', () => {
        expect(
            classSkillIssues({
                skills: { athletics: true, perception: true, survival: true },
                cls,
                otherSources: [],
            })[0].code
        ).toBe('CHOICE_COUNT');
    });

    it('ignores skills from background or other picks', () => {
        expect(
            classSkillIssues({
                skills: { arcana: true, athletics: true, survival: true },
                cls,
                otherSources: ['arcana'],
            })
        ).toEqual([]);
    });

    it('does not restrict classes without a skill list', () => {
        expect(
            classSkillIssues({
                skills: { arcana: true },
                cls: { skillChoices: { count: 0, from: [] } },
                otherSources: [],
            })
        ).toEqual([]);
    });
});

describe('skillIdsInPicks', () => {
    it('collects nested skill ids', () => {
        expect(
            skillIdsInPicks({
                a: [
                    { id: 'arcana' },
                    { id: 'x', picks: { b: [{ id: 'stealth' }] } },
                ],
            })
        ).toEqual(['arcana', 'stealth']);
    });
});

const thief: GameClassData = {
    ...rogue,
    skillChoices: {
        count: 2,
        from: ['stealth', 'acrobatics', 'insight', 'perception'],
    },
};

const bard: GameClassData = {
    ...thief,
    skillChoices: { count: 3, from: [] },
};

const heroRefs = {
    race: elf,
    classesById: { [thief.id]: thief },
    featsById: {},
    backgroundsById: {
        spy: {
            id: 'spy',
            name: 'Spy',
            icon: null,
            description: null,
            choices: [],
            skillProficiencies: ['stealth' as const],
            toolProficiencies: [],
            originFeatId: null,
            equipmentText: null,
        },
    },
};

const hero = (extra: Partial<ChoicesState> = {}): ChoicesState => ({
    raceChoices: {},
    feats: [],
    classes: [{ classId: thief.id, level: 1 }],
    ...extra,
});

describe('classSkillChoice', () => {
    it('offers the class list and keeps the picks that are on it', () => {
        expect(
            classSkillChoice(hero(), heroRefs, ['insight', 'arcana', 'insight'])
        ).toEqual({
            options: ['stealth', 'acrobatics', 'insight', 'perception'],
            picked: ['insight'],
            target: 2,
        });
    });

    it('does not count a skill the background or the race already gives', () => {
        const choice = classSkillChoice(
            hero({
                backgroundId: 'spy',
                raceChoices: { 'keen-senses': [{ id: 'insight' }] },
            }),
            heroRefs,
            ['stealth', 'insight', 'acrobatics']
        );

        expect(choice.options).toEqual(['acrobatics', 'perception']);
        expect(choice.picked).toEqual(['acrobatics']);
    });

    it('takes a doubled skill for expertise as a class pick still', () => {
        const state = hero({
            classes: [
                {
                    classId: thief.id,
                    level: 1,
                    choices: { 'expertise-1': [{ id: 'stealth' }] },
                },
            ],
        });

        expect(classSkillChoice(state, heroRefs, ['stealth']).picked).toEqual([
            'stealth',
        ]);
    });

    it('never keeps more than the class gives nor asks for more than is left', () => {
        expect(
            classSkillChoice(hero(), heroRefs, [
                'perception',
                'stealth',
                'insight',
            ]).picked
        ).toEqual(['perception', 'stealth']);

        const few = {
            ...heroRefs,
            classesById: {
                [thief.id]: {
                    ...thief,
                    skillChoices: { count: 2, from: ['stealth' as const] },
                },
            },
        };

        expect(classSkillChoice(hero(), few).target).toBe(1);
        expect(
            classSkillChoice(hero({ backgroundId: 'spy' }), few).target
        ).toBe(0);
    });

    it('offers any skill when the class names a number but no list', () => {
        const free = {
            ...heroRefs,
            classesById: { [thief.id]: bard },
        };

        expect(classSkillChoice(hero(), free, ['arcana'])).toEqual({
            options: [...SKILL_KEYS],
            picked: ['arcana'],
            target: 3,
        });
        expect(
            classSkillChoice(hero({ backgroundId: 'spy' }), free).options
        ).toEqual(SKILL_KEYS.filter((s) => s !== 'stealth'));
    });

    it('asks for nothing when the class gives no skills at all', () => {
        const none = {
            ...heroRefs,
            classesById: {
                [thief.id]: { ...thief, skillChoices: { count: 0, from: [] } },
            },
        };

        expect(classSkillChoice(hero(), none, ['arcana'])).toEqual({
            options: [],
            picked: [],
            target: 0,
        });
    });

    it('asks for nothing without a class', () => {
        expect(
            classSkillChoice(hero({ classes: [] }), heroRefs, ['stealth'])
        ).toEqual({ options: [], picked: [], target: 0 });
    });
});

describe('pickedSkillIssues', () => {
    const options: SkillKey[] = ['stealth', 'insight', 'perception'];

    const choice = { options, target: 2 };

    const codes = (sent?: SkillKey[]) =>
        pickedSkillIssues(choice, sent).map((i) => [i.path, i.code]);

    it('accepts exactly what the class gives', () => {
        expect(codes(['stealth', 'insight'])).toEqual([]);
    });

    it.each<[SkillKey[] | undefined, string]>([
        [undefined, 'CHOICE_INCOMPLETE'],
        [['stealth'], 'CHOICE_INCOMPLETE'],
        [['stealth', 'stealth'], 'CHOICE_INCOMPLETE'],
        [['stealth', 'insight', 'perception'], 'CHOICE_COUNT'],
        [['stealth', 'arcana'], 'SKILL_NOT_ALLOWED'],
    ])('refuses %j with %s', (sent, code) => {
        expect(codes(sent)).toEqual([['skills', code]]);
    });
});

describe('stored class skills', () => {
    it('reads the level-1 skills of the class list back as its picks', () => {
        expect(
            storedClassSkills(
                { arcana: 1, stealth: true, insight: 2, perception: 1 },
                thief
            )
        ).toEqual(['stealth', 'perception']);
        expect(storedClassSkills({ stealth: 1 }, undefined)).toEqual([]);
    });

    it('reads and swaps the picks of a class that allows any skill', () => {
        const stored = { arcana: 1, stealth: 2, medicine: 1 };

        expect(storedClassSkills(stored, bard)).toEqual(['arcana', 'medicine']);
        expect(withClassSkills(stored, bard, ['history'])).toEqual({
            stealth: 2,
            history: 1,
        });
    });

    it('replaces the old picks and keeps what the DM set by hand', () => {
        expect(
            withClassSkills(
                { arcana: 1, stealth: 1, acrobatics: 1, insight: 2 },
                thief,
                ['insight', 'perception']
            )
        ).toEqual({ arcana: 1, insight: 2, perception: 1 });
    });

    it('keeps a class skill given above the count', () => {
        expect(
            withClassSkills(
                { stealth: 1, acrobatics: 1, perception: 1 },
                thief,
                ['stealth', 'insight']
            )
        ).toEqual({ stealth: 1, perception: 1, insight: 1 });
    });
});
