import { describe, expect, it } from 'vitest';

import {
    alert,
    elf,
    featsById,
    magicInitiate,
    refs as baseRefs,
    rogue,
} from '@/systems/d20/__tests__/rules/choices/fixtures';
import {
    boardDone,
    boardError,
    boardItems,
    boardKindOf,
    boardPicks,
    issueStep,
    scoresWithPicks,
    withBoardPicks,
} from '@/systems/d20/rules/quiz/board';
import type { ChoiceIssue, ChoicesState } from '@/systems/d20/types/choices';
import type { Choice } from '@/systems/d20/types/choices';
import type { GameClassData } from '@/systems/d20/types/classes';

const option = (id: string, extra: Partial<Choice> = {}): Choice => ({
    id,
    label: id,
    level: 1,
    count: 1,
    kind: 'option',
    options: [{ id: 'a', name: 'A', abilities: [] }],
    ...extra,
});

const kit = option('starting-equipment', { atCreation: true });

const mastery = option('weapon-mastery-1', { count: 2 });

const style = option('fighting-style-1', {
    kind: 'feat',
    featTypes: ['fightingStyle'],
});

const later = option('later', { level: 3 });

const fighter: GameClassData = {
    ...rogue,
    id: 'fighter',
    name: 'Fighter',
    subclasses: [],
    features: [
        {
            ...rogue.features[0],
            choices: [mastery, style, option('order'), later, kit],
        },
    ],
};

const refs = {
    ...baseRefs,
    race: elf,
    classesById: { fighter },
    feats: Object.values(featsById),
};

const state: ChoicesState = {
    raceChoices: {},
    feats: [],
    classes: [{ classId: 'fighter', level: 1 }],
};

const hero = { level: 1, classMode: true };

const scores = () => ({
    strength: 10,
    dexterity: 10,
    constitution: 10,
    intelligence: 10,
    wisdom: 10,
    charisma: 10,
});

const items = (s: ChoicesState = state) =>
    boardItems(s, refs, hero, { origin: 'Origin feat' });

describe('boardKindOf', () => {
    it('recognises combat choices by data, not by label', () => {
        expect([kit, mastery, style, later].map(boardKindOf)).toEqual([
            'kit',
            'mastery',
            'style',
            'choice',
        ]);
    });
});

describe('boardItems', () => {
    it('puts the kit, the style and the mastery on the combat board in this order', () => {
        expect(items().combat.map((i) => i.step.choice.id)).toEqual([
            'starting-equipment',
            'fighting-style-1',
            'weapon-mastery-1',
        ]);
    });

    it('lists the rest, without choices of later levels', () => {
        const ids = items().choices.map((i) => i.step.choice.id);

        expect(ids).toContain('elven-lineage');
        expect(ids).toContain('order');
        expect(ids).not.toContain('later');
    });

    it('offers a free origin feat only without a background', () => {
        const ids = (s: ChoicesState) =>
            items(s).choices.map((i) => i.step.choice.id);

        expect(ids(state)).toContain('origin');
        expect(ids({ ...state, backgroundId: 'bg' })).not.toContain('origin');
    });

    it('keeps an answered choice and counts its picks', () => {
        const item = items().combat[2];

        const next = withBoardPicks(state, item, [{ id: 'a' }]);

        expect(items(next).combat[2]).toMatchObject({ picked: 1, target: 2 });
        expect(boardPicks(next, item)).toEqual([{ id: 'a' }]);
    });

    it('reads and replaces the origin feat, leaving feats of the DM', () => {
        const withDm: ChoicesState = {
            ...state,
            feats: [{ id: 'grappler', source: 'dm' }],
        };

        const item = items(withDm).choices.find(
            (i) => i.step.choice.id === 'origin'
        );

        if (!item) throw new Error('no origin item');

        const next = withBoardPicks(withDm, item, [{ id: alert.id }]);

        expect(next.feats).toEqual([
            { id: 'grappler', source: 'dm' },
            { id: alert.id, source: 'origin' },
        ]);
        expect(boardPicks(next, item)).toEqual([{ id: alert.id }]);
    });
});

describe('choices of a picked feat', () => {
    const pickOrigin = (s: ChoicesState) => {
        const origin = items(s).choices.find(
            (i) => i.step.choice.id === 'origin'
        );

        return withBoardPicks(s, origin!, [{ id: magicInitiate.id }]);
    };

    const withDm: ChoicesState = {
        ...state,
        feats: [{ id: 'grappler', source: 'dm' }],
    };

    const nestedOf = (s: ChoicesState) =>
        items(s).choices.filter((i) => i.within);

    it('are categories of their own, with their pick written into the feat', () => {
        const picked = pickOrigin(withDm);

        const nested = nestedOf(picked);

        expect(nested.map((i) => i.step.choice.id)).toEqual(
            magicInitiate.choices.map((c) => c.id)
        );
        expect(nested[0].step).toMatchObject({
            key: `feats.1.${magicInitiate.choices[0].id}`,
            source: { owner: 'feat', name: magicInitiate.name },
        });

        const answered = withBoardPicks(picked, nested[0], [{ id: 'x' }]);

        expect(boardPicks(answered, nested[0])).toEqual([{ id: 'x' }]);
        expect(answered.feats).toEqual([
            { id: 'grappler', source: 'dm' },
            {
                id: magicInitiate.id,
                source: 'origin',
                picks: { [magicInitiate.choices[0].id]: [{ id: 'x' }] },
            },
        ]);
        expect(nestedOf(state)).toEqual([]);
    });

    it('show their own issues, the feat keeps the rest', () => {
        const all = items(pickOrigin(state)).choices;

        const [first] = all.filter((i) => i.within);

        const issues: ChoiceIssue[] = [
            {
                path: first.step.key,
                code: 'CHOICE_INCOMPLETE',
                message: 'inner',
            },
        ];

        expect(boardError(issues, first, all)).toBe('inner');
        expect(boardError(issues, first.within!.item, all)).toBeUndefined();
    });
});

describe('boardDone', () => {
    const done = (board: 'combat' | 'choices', s: ChoicesState) =>
        boardDone(items(s)[board], s, refs, { ...hero, scores: scores() });

    const answered = (s: ChoicesState): ChoicesState =>
        items(s)
            .combat.filter((i) => i.kind !== 'kit')
            .reduce(
                (next, item) =>
                    withBoardPicks(
                        next,
                        item,
                        Array.from({ length: item.target }, () => ({
                            id: 'a',
                        }))
                    ),
                s
            );

    it('needs every required pick but never the kit', () => {
        expect(done('combat', state)).toBe(false);
        expect(done('combat', answered(state))).toBe(true);
    });

    it('waits for the free origin feat', () => {
        expect(done('choices', state)).toBe(false);
    });
});

describe('boardError', () => {
    const issue = (path: string) => ({
        path,
        code: 'CHOICE_INCOMPLETE' as const,
        message: path,
    });

    it('finds the issue of an item, nested ones included', () => {
        const [, styleItem] = items().combat;

        const path = `${styleItem.step.key}.0.weapon`;

        expect(boardError([issue(path)], styleItem)).toBe(path);
        expect(
            boardError([issue('classes.other.x')], styleItem)
        ).toBeUndefined();
    });
});

describe('issueStep', () => {
    it('leads to the board that shows the refused answer', () => {
        const { combat } = items();

        const at = (path: string): ChoiceIssue[] => [
            { path, code: 'CHOICE_UNKNOWN', message: 'x' },
        ];

        expect(issueStep(combat, at('classes.fighter.fighting-style-1'))).toBe(
            'combat'
        );
        expect(issueStep(combat, at('classes.fighter.order'))).toBe('choices');
        expect(issueStep(combat, at('skills'))).toBe('skills');
    });
});

describe('scoresWithPicks', () => {
    it('adds the picked increases to the base scores', () => {
        const raise = option('raise', {
            kind: 'abilityScore',
            points: 3,
            options: undefined,
        });

        const raised = scoresWithPicks(
            {
                ...state,
                raceChoices: {
                    raise: [
                        { id: 'strength' },
                        { id: 'strength' },
                        { id: 'wisdom' },
                    ],
                },
            },
            { ...refs, race: { ...elf, choices: [raise] } },
            { ...hero, scores: scores() }
        );

        expect(raised).toEqual({ ...scores(), strength: 12, wisdom: 11 });
    });
});
