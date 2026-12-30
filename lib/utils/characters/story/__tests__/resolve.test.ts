import { describe, expect, it } from 'vitest';

import type { ComposedStory } from '../compose';
import { resolveStoryIdentity } from '../resolve';

type Identity = { name: string } & Partial<
    Pick<ComposedStory, 'background' | 'goals'>
>;

type Input = Parameters<typeof resolveStoryIdentity<Identity>>[0];

const composed = (background: string, ...goals: string[]): ComposedStory => ({
    background,
    goals: goals.map((text) => ({ text, kind: 'main' as const })),
    truncated: false,
});

const typed = (...goals: string[]) =>
    goals.map((text) => ({ text, kind: 'personal' as const }));

const resolve = (over: Partial<Input>) =>
    resolveStoryIdentity<Identity>({
        identity: { name: 'Hans' },
        composed: composed(''),
        bgTouched: false,
        quizGoals: [],
        goalsMax: 5,
        ...over,
    });

const goalTexts = (r: ReturnType<typeof resolve>) =>
    r.identity.goals?.map((g) => g.text);

describe('resolveStoryIdentity', () => {
    it('fills an empty biography and adds the goals', () => {
        const r = resolve({ composed: composed('From a town.', 'Get rich') });

        expect(r.identity).toEqual({
            name: 'Hans',
            background: 'From a town.',
            goals: [{ text: 'Get rich', kind: 'main' }],
        });
        expect(r.quizGoals).toEqual(['Get rich']);
    });

    it('an unanswered story adds no fields', () => {
        expect(resolve({}).identity).toEqual({ name: 'Hans' });
    });

    it('follows changed answers while the biography is not edited by hand', () => {
        const r = resolve({
            identity: { name: 'Hans', background: 'Old.' },
            composed: composed('New.'),
        });

        expect(r.identity.background).toBe('New.');
    });

    it('never overwrites a biography edited by hand', () => {
        const r = resolve({
            identity: { name: 'Hans', background: 'mine' },
            composed: composed('From a town.'),
            bgTouched: true,
        });

        expect(r.identity.background).toBe('mine');
    });

    it('replaces the old quiz goals and keeps the typed ones', () => {
        const r = resolve({
            identity: { name: 'Hans', goals: typed('First', 'Typed') },
            composed: composed('', 'Second'),
            quizGoals: ['First'],
        });

        expect(goalTexts(r)).toEqual(['Typed', 'Second']);
        expect(r.quizGoals).toEqual(['Second']);
    });

    it('a typed goal is not doubled by the same answer', () => {
        const r = resolve({
            identity: { name: 'Hans', goals: typed('Get rich') },
            composed: composed('', 'Get rich'),
        });

        expect(goalTexts(r)).toEqual(['Get rich']);
    });

    it('stops at five goals, the typed ones first', () => {
        const r = resolve({
            identity: { name: 'Hans', goals: typed('T1', 'T2', 'T3') },
            composed: composed('', 'A', 'B', 'C'),
        });

        expect(goalTexts(r)).toEqual(['T1', 'T2', 'T3', 'A', 'B']);
        expect(r.quizGoals).toEqual(['A', 'B']);
    });

    it('a quiz goal the user removed does not come back with other answers', () => {
        const once = resolve({
            identity: { name: 'Hans', goals: [] },
            composed: composed('From a town.', 'Get rich'),
            quizGoals: ['Get rich'],
        });

        expect(goalTexts(once)).toEqual([]);

        const twice = resolve({
            identity: once.identity,
            composed: composed('From a village.', 'Get rich'),
            quizGoals: once.quizGoals,
        });

        expect(goalTexts(twice)).toEqual([]);
    });
});
