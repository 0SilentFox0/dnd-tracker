// @vitest-environment happy-dom

import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PlayerQuizForm } from '../PlayerQuizForm';

import '@/lib/test/install-systems';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { parseRules } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

const state = vi.hoisted(() => ({
    values: {} as Record<string, unknown>,
    races: { data: [] as { name: string }[], isSuccess: true },
    classes: null as unknown,
    system: undefined as unknown,
    rolling: false,
    isSuccess: false,
    issues: [] as unknown[],
    run: vi.fn(),
    skip: vi.fn(),
}));

vi.mock('@/systems/d20/hooks/hero/draft/usePlayerDraftForm', () => ({
    usePlayerDraftForm: () => ({
        form: {
            values: state.values,
            set: vi.fn(),
            setArchetype: vi.fn(),
            classes: state.classes,
        },
        choices: {
            enabled: !!state.classes,
            data: { raceChoices: {}, feats: [], classes: [] },
            set: vi.fn(),
        },
        generate: {},
        ai: { available: false, avatar: { available: false } },
        submit: {
            run: state.run,
            error: null,
            choiceIssues: state.issues,
            isPending: false,
            isSuccess: state.isSuccess,
        },
        scoreStatus: { valid: true },
        reveal: {
            rolling: state.rolling,
            settled: new Set(),
            display: {},
            skip: state.skip,
        },
    }),
}));
vi.mock('@/systems/d20/hooks/hero/useChoiceRefs', () => ({
    useChoiceRefs: () => ({
        ready: false,
        race: null,
        classesById: {},
        featsById: {},
        spellsById: {},
        feats: [],
        spells: [],
    }),
}));
vi.mock('@/systems/d20/hooks/hero/quiz/useSkillLedger', () => ({
    useSkillLedger: () => ({ view: null }),
}));
vi.mock('@/lib/hooks/characters/quiz/useArchetypeOptions', () => ({
    useArchetypeOptions: () => ({
        options: [{ value: 'warrior', label: 'Warrior' }],
    }),
}));
vi.mock('@/lib/hooks/races', () => ({ useRaces: () => state.races }));
vi.mock('@/lib/hooks/systems', () => ({
    useRuleSystem: () => ({ system: state.system }),
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/components/onboarding/OnboardingHint', () => ({
    OnboardingHint: () => null,
}));
vi.mock('@/systems/d20/ui/hero/quiz/board/QuizCombatBoard', () => ({
    QuizCombatBoard: () => <p>combat board</p>,
}));
vi.mock('@/systems/d20/ui/hero/quiz/board/QuizChoiceBoard', () => ({
    QuizChoiceBoard: () => <p>choice board</p>,
}));
vi.mock('@/components/common/fields/ImageUpload', () => ({
    ImageUpload: () => null,
}));
vi.mock('../AbilityScoresPicker', () => ({ AbilityScoresPicker: () => null }));

const show = (characterId?: string) =>
    renderWithConfirm(
        <PlayerQuizForm campaignId="c1" characterId={characterId} />
    );

const submit = () =>
    screen.getByRole<HTMLButtonElement>('button', {
        name: 'characters.draft.submit',
    });

const openExtras = () =>
    fireEvent.click(
        screen.getByRole('button', { name: /characterQuiz\.extras\.open/ })
    );

const mageMode = () => ({ list: [{ id: 'mage', name: 'Mage' }], set: vi.fn() });

describe('PlayerQuizForm', () => {
    beforeEach(() => {
        state.values = {
            name: 'Aria',
            race: 'Elf',
            class: 'Mage',
            archetype: 'warrior',
            strength: 10,
            dexterity: 10,
            constitution: 10,
            intelligence: 10,
            wisdom: 10,
            charisma: 10,
        };
        state.races = { data: [{ name: 'Elf' }], isSuccess: true };
        state.classes = null;
        state.system = undefined;
        state.rolling = false;
        state.isSuccess = false;
        state.run.mockClear();
        state.skip.mockClear();
    });

    afterEach(cleanup);

    it('opens a new draft on the name and race screen without a mode toggle', () => {
        show();

        expect(screen.getByText('characterQuiz.player.titleNew')).toBeTruthy();
        expect(
            screen.getByRole('textbox', { name: 'characterQuiz.q.name.title' })
        ).toBeTruthy();
        expect(screen.getByRole('radio', { name: 'Elf' })).toBeTruthy();
        expect(
            screen
                .getByRole('textbox', { name: 'characterQuiz.q.name.title' })
                .getAttribute('maxlength')
        ).toBe('100');
        expect(screen.queryByText('characterQuiz.mode.quick')).toBeNull();
        expect(screen.queryByText('characterQuiz.mode.advanced')).toBeNull();
    });

    it('disables submit and explains why when the campaign has no races', () => {
        state.races = { data: [], isSuccess: true };
        show();

        expect(submit().disabled).toBe(true);
        expect(
            screen.getAllByText('characters.draft.noRaces').length
        ).toBeGreaterThan(0);
    });

    it('jumps to the class tiles when class mode has no class', () => {
        state.classes = mageMode();
        show();

        fireEvent.click(submit());

        expect(state.run).not.toHaveBeenCalled();
        expect(screen.getByRole('radio', { name: 'Mage' })).toBeTruthy();
        expect(
            screen.getByText(/characterQuiz\.missing\.class/)
        ).toBeTruthy();
    });

    it('locks the questions while rolling and skips on Escape', () => {
        state.rolling = true;
        show();

        expect(submit().disabled).toBe(true);
        expect(
            screen
                .getByRole('textbox', { name: 'characterQuiz.q.name.title' })
                .closest('fieldset')?.disabled
        ).toBe(true);

        expect(screen.getByRole('status').textContent).toBe(
            'characters.draft.waitAnimation'
        );
        expect(screen.queryByRole('alert')).toBeNull();

        fireEvent.keyDown(window, { key: 'Escape' });

        expect(state.skip).toHaveBeenCalled();
    });

    it('submits a filled draft without a portrait or biography', () => {
        show();

        fireEvent.click(submit());

        expect(state.run).toHaveBeenCalledTimes(1);
    });

    it('shows the awaiting-approval screen after a successful submit', () => {
        state.isSuccess = true;
        show();

        expect(screen.getByText('characterQuiz.submitted.title')).toBeTruthy();
        expect(
            screen
                .getByRole('link', { name: 'characterQuiz.submitted.toHero' })
                .getAttribute('href')
        ).toBe('/campaigns/c1/character');
        expect(document.getElementById('player-quiz-form')).toBeNull();
        expect(document.activeElement).toBe(
            screen.getByRole('heading', {
                name: 'characterQuiz.submitted.title',
            })
        );
    });

    it('titles an existing draft as an edit', () => {
        show('h1');

        expect(screen.getByText('characterQuiz.player.titleEdit')).toBeTruthy();
    });

    it.each([
        ['homm', undefined, true],
        ['dnd5e', [] as string[], false],
    ])('archetype question in %s: %s %s', (key, modules, shown) => {
        state.system = ruleSystemOf(parseRules({ system: { key, modules } }));
        show();

        expect(screen.getByText('characterQuiz.q.class.title')).toBeTruthy();
        openExtras();
        expect(
            screen.queryAllByText('characterQuiz.q.archetype.title').length > 0
        ).toBe(shown);
    });

    it('hides the archetype question in class mode', () => {
        state.system = ruleSystemOf(parseRules({ system: { key: 'homm' } }));
        state.classes = mageMode();
        show();

        expect(screen.getByRole('radio', { name: 'Mage' })).toBeTruthy();
        openExtras();
        expect(
            screen.queryByText('characterQuiz.q.archetype.title')
        ).toBeNull();
    });

    it('walks all six steps with Continue and explains the empty skills step', () => {
        show();

        const next = () =>
            fireEvent.click(
                screen.getByRole('button', { name: /characterQuiz\.continue/ })
            );

        next();
        expect(screen.getByText('combat board')).toBeTruthy();
        next();
        next();
        expect(
            screen.getByText('characterQuiz.board.noSkills.title')
        ).toBeTruthy();
        expect(screen.getByText('characterQuiz.q.skills.title')).toBeTruthy();
        expect(screen.queryByText(/characterQuiz\.q\.skills\.\w*hint/i)).toBeNull();
        next();
        expect(screen.getByText('choice board')).toBeTruthy();
        next();
        expect(
            screen.getByRole('navigation', { name: 'heroStory.parts' })
        ).toBeTruthy();
        expect(
            screen.queryByRole('button', { name: /characterQuiz\.continue/ })
        ).toBeNull();
    });
});
