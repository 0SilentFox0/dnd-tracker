import { describe, expect, it } from 'vitest';

import { planDraft } from '../plan';
import {
    buildWfrpQuiz,
    careerPickValid,
    questionOfError,
    stepOfError,
    wfrpFilled,
    type WfrpFilledInput,
} from '../quiz';

import messages from '@/messages/uk/wfrpCreation.json';
import { DEFAULT_ADVANCEMENT_RULES } from '@/systems/wfrpcareers/rules/advancement/rules';

const canon = { canon: true, needsPlayer: false, identityOnly: false };

const stepIds = (o: Parameters<typeof buildWfrpQuiz>[0]) =>
    buildWfrpQuiz(o).steps.map((s) => s.id);

const questionIds = (o: Parameters<typeof buildWfrpQuiz>[0], step: string) =>
    buildWfrpQuiz(o)
        .steps.find((s) => s.id === step)
        ?.questions.map((q) => q.id);

describe('buildWfrpQuiz', () => {
    it('canon has six steps, the skills one among them', () => {
        expect(stepIds(canon)).toEqual([
            'species',
            'career',
            'stats',
            'skills',
            'talents',
            'story',
        ]);
        expect(questionIds(canon, 'stats')).toEqual(['stats', 'careerBonus']);
        expect(questionIds(canon, 'talents')).toEqual([
            'speciesTalents',
            'randomTalents',
            'careerTalent',
        ]);
    });

    it('without canon there is no skills step, no career bonus and only the random talents', () => {
        const legacy = { ...canon, canon: false };

        expect(stepIds(legacy)).toEqual([
            'species',
            'career',
            'stats',
            'talents',
            'story',
        ]);
        expect(questionIds(legacy, 'stats')).toEqual(['stats']);
        expect(questionIds(legacy, 'talents')).toEqual(['randomTalents']);
    });

    it('editing a saved draft asks for the name only', () => {
        const edit = { ...canon, identityOnly: true };

        expect(stepIds(edit)).toEqual(['identity']);
        expect(questionIds(edit, 'identity')).toEqual(['name']);
    });

    it('the player question appears only for a hero that needs an owner', () => {
        expect(questionIds(canon, 'species')).toEqual(['name', 'species']);
        expect(questionIds({ ...canon, needsPlayer: true }, 'species')).toEqual(
            ['name', 'player', 'species']
        );
    });

    it('everything but the story is required', () => {
        const optional = buildWfrpQuiz({ ...canon, needsPlayer: true })
            .steps.flatMap((s) => s.questions)
            .filter((q) => !q.required)
            .map((q) => q.id);

        expect(optional).toEqual(['story']);
    });
});

describe('questionOfError', () => {
    it.each([
        ['PROFILE_NOT_READY', 'species'],
        ['CAREER_UNKNOWN', 'career'],
        ['CAREER_NOT_IN_TABLE', 'career'],
        ['CAREER_SKILLS', 'careerSkills'],
        ['SKILL_CAP', 'careerSkills'],
        ['STATS_DISTRIBUTION', 'careerBonus'],
        ['POINTS_BUDGET', 'stats'],
        ['SPECIES_SKILLS', 'speciesSkills'],
        ['SPECIES_TALENTS', 'speciesTalents'],
        ['TALENT_CAREER', 'careerTalent'],
        ['TALENT_COUNT', 'randomTalents'],
        ['FEAT_UNKNOWN', 'randomTalents'],
        ['constructor', undefined],
    ])('%s belongs to %s', (code, question) => {
        expect(questionOfError(code)).toBe(question);
    });

    it('every error the player can read has a canon step to go to', () => {
        const def = buildWfrpQuiz(canon);

        const lost = Object.keys(messages.errors).filter(
            (code) => !stepOfError(def, code)
        );

        expect(lost).toEqual([]);
    });

    it('a code without a screen leads nowhere', () => {
        expect(stepOfError(buildWfrpQuiz(canon), 'SOMETHING_NEW')).toBe(
            undefined
        );
    });
});

describe('careerPickValid', () => {
    const rolls = [
        { careerId: 'a', roll: 10 },
        { careerId: 'b', roll: 80 },
    ];

    it('rolled mode accepts only the first rolled career', () => {
        expect(careerPickValid('rolled', 'a', rolls)).toBe(true);
        expect(careerPickValid('rolled', 'b', rolls)).toBe(false);
        expect(careerPickValid('rolled', 'a', [])).toBe(false);
    });

    it('choice mode accepts any rolled career', () => {
        expect(careerPickValid('choice', 'b', rolls)).toBe(true);
        expect(careerPickValid('choice', 'z', rolls)).toBe(false);
    });

    it('free mode accepts anything', () => {
        expect(careerPickValid('free', 'z', [])).toBe(true);
    });
});

describe('wfrpFilled', () => {
    const complete: WfrpFilledInput = {
        name: 'Hans',
        ownerId: 'u1',
        profile: {
            mods: {},
            move: 4,
            fate: 2,
            extraWounds: 0,
            talents: [],
            randomTalentCount: 1,
            randomTalents: [{ max: 100, featId: 'f1' }],
            careerTable: [{ max: 100, careerId: 'ca' }],
            skillPicks: { count: 2, options: ['a', 'b', 'c'] },
            talentChoices: [
                ['t1', 't2'],
                ['t3', 't4'],
            ],
        },
        picks: {
            career: { mode: 'free', careerId: 'ca' },
            stats: { mode: 'rolled', rolls: Array(10).fill(10) },
            talents: ['f1'],
            canon: { speciesSkills: ['a', 'b'], speciesTalents: ['t1', 't3'] },
        },
        careerRolls: [],
        careerBonus: { keys: ['ws', 'int', 'wp'], values: { ws: 6 }, cap: 6 },
        talentCount: 1,
        preview: {
            ok: true,
            characteristics: {} as never,
            experience: 0,
            kit: [],
            items: [],
        },
        story: true,
    };

    const bonus = (
        values: Record<string, number>,
        cap = 6
    ): WfrpFilledInput['careerBonus'] => ({
        keys: ['ws', 'int', 'wp'],
        values,
        cap,
    });

    const failed = (...errors: string[]): WfrpFilledInput['preview'] => ({
        ok: false,
        errors,
    });

    const picks = (
        over: Partial<WfrpFilledInput['picks']>
    ): Pick<WfrpFilledInput, 'picks'> => ({
        picks: { ...complete.picks, ...over },
    });

    const open = (over: Partial<WfrpFilledInput>) =>
        Object.entries(wfrpFilled({ ...complete, ...over }))
            .filter(([, done]) => !done)
            .map(([id]) => id);

    it('a finished hero leaves nothing open', () => {
        expect(open({})).toEqual([]);
    });

    it.each<[string, Partial<WfrpFilledInput>, string[]]>([
        ['a blank name', { name: '  ' }, ['name']],
        ['no owner', { ownerId: '' }, ['player']],
        [
            'an unready profile',
            { preview: failed('PROFILE_NOT_READY') },
            ['species', 'careerSkills', 'careerTalent'],
        ],
        [
            'one species skill of two',
            picks({
                canon: { speciesSkills: ['a'], speciesTalents: ['t1', 't3'] },
            }),
            ['speciesSkills'],
        ],
        [
            'a talent group without a pick',
            picks({
                canon: {
                    speciesSkills: ['a', 'b'],
                    speciesTalents: Object.assign([], { 1: 't3' }),
                },
            }),
            ['speciesTalents'],
        ],
        ['talents not rolled', picks({ talents: [] }), ['randomTalents']],
        [
            'characteristics not rolled',
            picks({ stats: { mode: 'rolled', rolls: [] } }),
            ['stats'],
        ],
        [
            'too much career bonus',
            {
                careerBonus: bonus({ ws: 6 }, 3),
                preview: failed('STATS_DISTRIBUTION'),
            },
            ['careerBonus'],
        ],
        [
            'a career bonus nobody has spent',
            { careerBonus: bonus({}) },
            ['careerBonus'],
        ],
        [
            'a career bonus spent in part',
            { careerBonus: bonus({ ws: 3, int: 2 }) },
            ['careerBonus'],
        ],
        [
            'a skill over the cap',
            { preview: failed('SKILL_CAP') },
            ['careerSkills'],
        ],
        [
            'unspent career skills',
            { preview: failed('CAREER_SKILLS') },
            ['careerSkills'],
        ],
        [
            'no career talent',
            { preview: failed('TALENT_CAREER') },
            ['careerTalent'],
        ],
        ['no story', { story: false }, ['story']],
    ])('%s keeps its question open', (_name, over, expected) => {
        expect(open(over)).toEqual(expected);
    });

    it.each<[string, WfrpFilledInput['careerBonus']]>([
        ['there is no career yet', { keys: [], values: {}, cap: 6 }],
        ['the points are free', bonus({}, 0)],
        ['the edition has no bonus', undefined],
    ])('asks for no career bonus while %s', (_name, careerBonus) => {
        expect(open({ careerBonus })).toEqual([]);
    });

    it('free characteristics need no roll', () => {
        expect(
            open(picks({ stats: { mode: 'free', points: Array(10).fill(10) } }))
        ).toEqual([]);
    });

    it('a career that does not fit its mode is not an answer', () => {
        expect(
            open(picks({ career: { mode: 'choice', careerId: 'ca' } }))
        ).toEqual(['career']);
    });

    it('a career without first-level skills and talents leaves nothing to answer', () => {
        const preview = planDraft(complete.picks, {
            profile: complete.profile!,
            rules: DEFAULT_ADVANCEMENT_RULES,
            careerIds: new Set(['ca']),
            featIds: new Set(['f1', 't1', 't3']),
            canon: {
                step: 5,
                tier1: {
                    ca: {
                        characteristics: ['ws', 'int', 'wp'],
                        skills: [],
                        talents: [],
                        trappings: [],
                    },
                },
            },
        });

        expect(open({ preview })).toEqual([]);
    });

    // the planner stops at an unknown career and never reports the picks behind it
    it('without a career its skills and talent stay open', () => {
        expect(
            open({
                ...picks({ career: { mode: 'rolled', careerId: '' } }),
                preview: failed('CAREER_UNKNOWN'),
            })
        ).toEqual(['career', 'careerSkills', 'careerTalent']);
    });

    it('without a plan the career picks stay open', () => {
        expect(open({ preview: undefined })).toEqual([
            'careerSkills',
            'careerTalent',
        ]);
    });
});
