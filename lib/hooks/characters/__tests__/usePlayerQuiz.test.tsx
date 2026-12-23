// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usePlayerQuiz } from '../usePlayerQuiz';

import '@/lib/test/install-systems';

const state = vi.hoisted(() => ({
    refs: { ready: false, race: undefined as unknown },
    issues: [] as unknown[],
    error: null as string | null,
    scoresValid: true,
    rolling: false,
    display: {} as Record<string, string | number>,
    classBased: false,
    races: [{ name: 'Elf' }] as unknown[],
    racesLoaded: true,
    values: {} as Record<string, unknown>,
    run: vi.fn(),
    skip: vi.fn(),
}));

const baseValues = () => ({
    name: 'A',
    race: 'Elf',
    class: 'Mage',
    classId: 'c1',
    strength: 10,
    dexterity: 10,
    constitution: 10,
    intelligence: 10,
    wisdom: 10,
    charisma: 10,
});

vi.mock('../usePlayerDraftForm', () => ({
    usePlayerDraftForm: () => ({
        form: {
            values: state.values,
            set: vi.fn(),
            classes: state.classBased ? { list: [], set: vi.fn() } : null,
        },
        choices: { enabled: state.classBased, data: {}, set: vi.fn() },
        generate: {},
        ai: {},
        submit: {
            run: state.run,
            error: state.error,
            choiceIssues: state.issues,
            isPending: false,
            isSuccess: false,
        },
        scoreStatus: { valid: state.scoresValid },
        reveal: {
            rolling: state.rolling,
            display: state.display,
            skip: state.skip,
            settled: new Set(),
        },
    }),
}));
vi.mock('../useChoiceRefs', () => ({ useChoiceRefs: () => state.refs }));
vi.mock('../useSkillLedger', () => ({
    useSkillLedger: () => ({ view: null }),
}));
vi.mock('../useArchetypeOptions', () => ({
    useArchetypeOptions: () => ({ options: [] }),
}));
vi.mock('@/lib/hooks/races', () => ({
    useRaces: () => ({ data: state.races, isSuccess: state.racesLoaded }),
}));
vi.mock('@/lib/hooks/systems', () => ({
    useRuleSystem: () => ({ system: undefined }),
}));

const submitEvent = () =>
    ({ preventDefault: vi.fn() }) as unknown as React.FormEvent<HTMLFormElement>;

const render = () =>
    renderHook(() => usePlayerQuiz({ campaignId: 'c1' }));

describe('usePlayerQuiz', () => {
    beforeEach(() => {
        state.refs = { ready: false, race: undefined };
        state.issues = [];
        state.error = null;
        state.scoresValid = true;
        state.rolling = false;
        state.display = {};
        state.classBased = false;
        state.races = [{ name: 'Elf' }];
        state.racesLoaded = true;
        state.values = baseValues();
        state.run.mockClear();
    });

    it('submits with refs when ready, otherwise with undefined', () => {
        const { result, rerender } = render();

        act(() => result.current.onSubmit(submitEvent()));
        expect(state.run).toHaveBeenLastCalledWith(undefined);

        state.refs = { ready: true, race: undefined };
        rerender();
        act(() => result.current.onSubmit(submitEvent()));
        expect(state.run).toHaveBeenLastCalledWith(state.refs);
    });

    it('class mode without classId reveals and jumps to the path screen', () => {
        state.classBased = true;
        state.values = { ...baseValues(), classId: undefined };

        const { result } = render();

        act(() => result.current.onSubmit(submitEvent()));

        expect(state.run).not.toHaveBeenCalled();
        expect(result.current.revealed).toBe(true);
        expect(result.current.quiz.step.id).toBe('basics');
        expect(result.current.quiz.screen.id).toBe('path');
    });

    it('jumps once on a new submit error, not on later edits', () => {
        const { result, rerender } = render();

        act(() => result.current.quiz.goTo('story'));
        expect(result.current.quiz.step.id).toBe('story');

        state.error = 'x';
        state.issues = [{ path: 'a' }, { path: 'b' }];
        state.refs = { ready: true, race: { choices: [{}] } };
        rerender();
        expect(result.current.quiz.step.id).toBe('choices');

        act(() => result.current.quiz.goTo('story'));
        state.values = { ...state.values, name: 'B' };
        rerender();
        expect(result.current.quiz.step.id).toBe('story');
    });

    it('blocks submit while rolling and previews the rolled values', () => {
        state.rolling = true;
        state.display = { name: 'Zed' };

        const { result } = render();

        act(() => result.current.onSubmit(submitEvent()));

        expect(result.current.blockedReason).toBe(
            'characters.draft.waitAnimation'
        );
        expect(state.run).not.toHaveBeenCalled();
        expect(result.current.preview.card.name).toBe('Zed');
    });

    it('reports no races once loaded and empty', () => {
        state.races = [];

        const { result } = render();

        expect(result.current.blockedReason).toBe('characters.draft.noRaces');
    });

    it('archetype is absent in class mode and without the column', () => {
        state.classBased = true;

        const { result } = render();

        expect(result.current.status.hasArchetype).toBe(false);
        expect(
            result.current.quiz.questions.map((q) => q.id)
        ).not.toContain('archetype');
    });
});
