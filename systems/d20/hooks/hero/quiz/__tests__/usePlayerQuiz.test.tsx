// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usePlayerQuiz } from '../usePlayerQuiz';

import '@/lib/test/install-systems';
import { parseRules } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { PlayerDraftFormOptions } from '@/systems/d20/hooks/hero/draft/usePlayerDraftForm';

const state = vi.hoisted(() => ({
    refs: {} as Record<string, unknown>,
    data: {} as Record<string, unknown>,
    issues: [] as unknown[],
    error: null as string | null,
    scoresValid: true,
    rolling: false,
    display: {} as Record<string, string | number>,
    settled: new Set<string>(),
    classBased: false,
    classes: [] as unknown[],
    set: vi.fn(),
    setClass: vi.fn(),
    races: [{ name: 'Elf' }] as unknown[],
    racesLoaded: true,
    values: {} as Record<string, unknown>,
    system: undefined as unknown,
    run: vi.fn(),
    skip: vi.fn(),
    setSkills: vi.fn(),
    view: null as unknown,
    ledger: null as unknown,
    guard: vi.fn(),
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

vi.mock('@/systems/d20/hooks/hero/draft/usePlayerDraftForm', () => ({
    usePlayerDraftForm: () => ({
        form: {
            values: state.values,
            set: state.set,
            classes: state.classBased
                ? { list: state.classes, set: state.setClass }
                : null,
        },
        choices: {
            enabled: state.classBased,
            data: state.data,
            set: vi.fn(),
            setSkills: state.setSkills,
        },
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
            settled: state.settled,
        },
    }),
}));
vi.mock('@/systems/d20/hooks/hero/draft/useDraftLeaveGuard', () => ({ useDraftLeaveGuard: state.guard }));
vi.mock('@/systems/d20/hooks/hero/useChoiceRefs', () => ({ useChoiceRefs: () => state.refs }));
vi.mock('../useSkillLedger', () => ({
    useSkillLedger: (options: unknown) => {
        state.ledger = options;

        return { view: state.view };
    },
}));
vi.mock('@/lib/hooks/characters/quiz/useArchetypeOptions', () => ({
    useArchetypeOptions: () => ({ options: [] }),
}));
vi.mock('@/lib/hooks/races', () => ({
    useRaces: () => ({ data: state.races, isSuccess: state.racesLoaded }),
}));
vi.mock('@/lib/hooks/systems', () => ({
    useRuleSystem: () => ({ system: state.system }),
}));

const refsOf = (patch: Record<string, unknown> = {}) => ({
    ready: false,
    race: null,
    classesById: {},
    featsById: {},
    spellsById: {},
    feats: [],
    spells: [],
    ...patch,
});

const raceWithChoice = {
    id: 'r1',
    name: 'Elf',
    choices: [
        {
            id: 'gift',
            label: 'Gift',
            level: 1,
            count: 1,
            kind: 'option',
            options: [{ id: 'a', name: 'A' }],
        },
    ],
};

const submitEvent = () =>
    ({ preventDefault: vi.fn() }) as unknown as React.FormEvent<HTMLFormElement>;

const render = (options: Partial<PlayerDraftFormOptions> = {}) =>
    renderHook(() => usePlayerQuiz({ campaignId: 'c1', ...options }));

describe('usePlayerQuiz', () => {
    beforeEach(() => {
        state.refs = refsOf();
        state.data = { raceChoices: {}, feats: [], classes: [] };
        state.issues = [];
        state.error = null;
        state.scoresValid = true;
        state.rolling = false;
        state.display = {};
        state.settled = new Set();
        state.classBased = false;
        state.classes = [];
        state.set.mockClear();
        state.setClass.mockClear();
        state.races = [{ name: 'Elf' }];
        state.racesLoaded = true;
        state.system = undefined;
        state.values = baseValues();
        state.view = null;
        state.run.mockClear();
        state.setSkills.mockClear();
    });

    it('preselects the first race and class only for a hero made by hand', () => {
        state.classBased = true;
        state.classes = [{ id: 'fighter', name: 'Fighter' }];
        state.values = { ...baseValues(), race: '', classId: undefined };
        state.system = ruleSystemOf(parseRules({ system: { key: 'dnd5e' } }));

        render({ initial: 'generate' });
        render({ characterId: 'ch1' });
        expect(state.set).not.toHaveBeenCalled();
        expect(state.setClass).not.toHaveBeenCalled();

        render();
        expect(state.set).toHaveBeenCalledWith('race', 'Elf');
        expect(state.setClass).toHaveBeenCalledWith('fighter');
    });

    it('hands the answers and the step to the question before leaving', () => {
        const { result } = render({ initial: 'generate' });

        act(() => result.current.quiz.goTo('story'));
        expect(state.guard).toHaveBeenLastCalledWith({
            initial: 'generate',
            values: state.values,
            stepIndex: result.current.quiz.stepIndex,
            saved: false,
            answered: false,
        });
        expect(result.current.quiz.stepIndex).toBeGreaterThan(0);
    });

    describe('class skills', () => {
        beforeEach(() => {
            const rogue = {
                id: 'c1',
                name: 'Rogue',
                features: [],
                subclasses: [],
                skillChoices: { count: 2, from: ['stealth', 'insight', 'arcana'] },
            };

            state.classBased = true;
            state.classes = [rogue];
            state.refs = refsOf({ ready: true, classesById: { c1: rogue } });
            state.data = {
                raceChoices: {},
                feats: [],
                classes: [{ classId: 'c1', level: 1 }],
            };
            state.view = {
                rows: [],
                proficiency: 2,
                budget: [{ source: 'class', picked: 5, allowed: 2 }],
            };
        });

        const pick = (classSkills?: string[]) => {
            state.values = { ...baseValues(), classSkills };

            return render().result.current;
        };

        it('are required, and lead back to their step', () => {
            const { result } = renderHook(() =>
                usePlayerQuiz({ campaignId: 'c1' })
            );

            expect(result.current.quiz.missing).toContainEqual({
                stepId: 'skills',
                questionId: 'skills',
            });

            act(() => result.current.onSubmit(submitEvent()));

            expect(state.run).not.toHaveBeenCalled();
            expect(result.current.quiz.step.id).toBe('skills');
        });

        it('are the only ones expertise and the ledger lean on', () => {
            expect(pick(['stealth']).board.hero.skills).toEqual({ stealth: 1 });
            expect(state.ledger).toMatchObject({ manual: { stealth: 1 } });
        });

        it('are toggled up to the number the class gives', () => {
            const one = pick(['stealth']).skills?.pick;

            one?.toggle('insight');
            expect(state.setSkills).toHaveBeenLastCalledWith([
                'stealth',
                'insight',
            ]);
            one?.toggle('stealth');
            expect(state.setSkills).toHaveBeenLastCalledWith([]);

            state.setSkills.mockClear();

            const full = pick(['stealth', 'insight']);

            full.skills?.pick?.toggle('arcana');
            expect(state.setSkills).not.toHaveBeenCalled();
            expect(full.skills?.budget).toEqual([
                { source: 'class', picked: 2, allowed: 2 },
            ]);
            expect(full.quiz.canCreate).toBe(true);
        });

        it('are not done while there is no class to pick them from', () => {
            state.values = { ...baseValues(), classId: undefined };
            state.data = { raceChoices: {}, feats: [], classes: [] };

            const { quiz } = render().result.current;

            expect(quiz.progress.skills).toEqual({ filled: 0, total: 1 });
        });
    });

    it('shows the scores with the picked increases on the card', () => {
        state.refs = refsOf({
            ready: true,
            race: {
                ...raceWithChoice,
                choices: [
                    {
                        ...raceWithChoice.choices[0],
                        kind: 'abilityScore',
                        points: 2,
                        options: undefined,
                    },
                ],
            },
        });
        state.data = {
            raceChoices: { gift: [{ id: 'strength' }, { id: 'strength' }] },
            feats: [],
            classes: [],
        };

        expect(render().result.current.preview.card.scores[0]).toMatchObject({
            key: 'strength',
            value: 12,
            mod: 1,
        });
    });

    it('is complete only once the refs are loaded', () => {
        const { result, rerender } = render();

        expect(result.current.quiz.canCreate).toBe(false);
        act(() => result.current.onSubmit(submitEvent()));
        expect(state.run).toHaveBeenLastCalledWith(
            undefined,
            false,
            expect.anything()
        );

        state.refs = refsOf({ ready: true });
        rerender();
        expect(result.current.quiz.canCreate).toBe(true);
        act(() => result.current.onSubmit(submitEvent()));
        expect(state.run).toHaveBeenLastCalledWith(
            state.refs,
            true,
            expect.anything()
        );
    });

    it('class mode without classId reveals and jumps to basics', () => {
        state.classBased = true;
        state.values = { ...baseValues(), classId: undefined };

        const { result } = render();

        act(() => result.current.onSubmit(submitEvent()));

        expect(state.run).not.toHaveBeenCalled();
        expect(result.current.revealed).toBe(true);
        expect(result.current.quiz.step.id).toBe('basics');
    });

    it('hides the default class text until a class is picked in class mode', () => {
        state.classBased = true;
        state.values = { ...baseValues(), classId: undefined };

        const { result, rerender } = render();

        expect(result.current.preview.card.className).toBe('');
        expect(result.current.preview.facts).toEqual([
            { kind: 'race', text: 'Elf' },
            { kind: 'class', text: '' },
        ]);

        state.values = baseValues();
        rerender();
        expect(result.current.preview.card.className).toBe('Mage');
    });

    it('jumps once on a new submit error, not on later edits', () => {
        const { result, rerender } = render();

        act(() => result.current.quiz.goTo('story'));
        expect(result.current.quiz.step.id).toBe('story');

        state.error = 'x';
        state.issues = [{ path: 'raceChoices.gift', message: 'pick' }];
        state.refs = refsOf({ ready: true, race: raceWithChoice });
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

    it('neither asks, preselects nor shows a race in a system without lineage', () => {
        state.system = {
            ...ruleSystemOf(parseRules({ system: { key: 'dnd5e' } })),
            lineage: false,
        };
        state.values = { ...baseValues(), race: '' };

        const { result, rerender } = render();

        expect(state.set).not.toHaveBeenCalled();
        expect(result.current.quiz.questions.map((q) => q.id)).not.toContain(
            'race'
        );
        expect(result.current.preview.facts.map((f) => f.kind)).not.toContain(
            'race'
        );

        state.races = [];
        rerender();
        expect(result.current.blockedReason).toBeNull();
    });

    it('reports no races once loaded and empty', () => {
        state.races = [];

        const { result } = render();

        expect(result.current.blockedReason).toBe('characters.draft.noRaces');
    });

    it.each([
        ['homm', undefined, false, true],
        ['homm', undefined, true, false],
        ['dnd5e', [] as string[], false, false],
    ])(
        'archetype question in %s (modules %s, class mode %s): %s',
        (key, modules, classBased, shown) => {
            state.system = ruleSystemOf(
                parseRules({ system: { key, modules } })
            );
            state.classBased = classBased;

            const { result } = render();

            expect(
                result.current.quiz.questions.some((q) => q.id === 'archetype')
            ).toBe(shown);
        }
    );

    it('asks to mark open choices when they are the only missing answer', () => {
        state.issues = [{ path: 'a' }];
        state.refs = refsOf({ ready: true, race: raceWithChoice });

        const { result } = render();

        act(() => result.current.onSubmit(submitEvent()));

        expect(state.run).toHaveBeenCalledWith(
            state.refs,
            false,
            expect.anything()
        );
    });

    it('another missing answer still blocks next to open choices', () => {
        state.issues = [{ path: 'a' }];
        state.refs = refsOf({ ready: true, race: raceWithChoice });
        state.values = { ...baseValues(), name: '' };

        const { result } = render();

        act(() => result.current.quiz.goTo('story'));
        act(() => result.current.onSubmit(submitEvent()));

        expect(state.run).not.toHaveBeenCalled();
        expect(result.current.quiz.step.id).toBe('basics');
    });

    it('is not ready on a board until its required choices are made', () => {
        state.refs = refsOf({ ready: true, race: raceWithChoice });

        const { result, rerender } = render();

        const done = (id: string) =>
            result.current.quiz.progress[id].filled ===
            result.current.quiz.progress[id].total;

        expect(done('choices')).toBe(false);
        expect(done('combat')).toBe(true);

        state.data = {
            raceChoices: { gift: [{ id: 'a' }] },
            feats: [],
            classes: [],
        };
        rerender();
        expect(done('choices')).toBe(true);
    });

    it('marks the portrait as rolling only until it settles', () => {
        state.rolling = true;
        state.display = { avatar: 'https://x/a.webp' };

        const { result, rerender } = render();

        expect(result.current.preview.portraitRolling).toBe(true);

        state.settled = new Set(['avatar']);
        rerender();
        expect(result.current.preview.portraitRolling).toBe(false);
    });
});
