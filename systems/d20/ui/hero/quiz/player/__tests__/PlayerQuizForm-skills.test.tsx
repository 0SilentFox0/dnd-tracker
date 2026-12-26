// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PlayerQuizForm } from '../PlayerQuizForm';

import '@/lib/test/install-systems';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { updateDraft } from '@/lib/api/characters';
import { parseRules } from '@/lib/utils/rules/schema';
import { emptyDraft } from '@/systems/d20/hooks/hero/draft/form-helpers';

const wizard = vi.hoisted(() => ({
    id: 'wizard',
    name: 'Wizard',
    icon: null,
    color: null,
    hitDie: 6,
    savingThrows: [],
    proficiencies: { armor: [], weapons: [], tools: [] },
    skillChoices: { count: 2, from: ['arcana', 'history', 'insight'] },
    caster: 'full',
    spellcastingAbility: 'intelligence',
    columns: [],
    features: [],
    subclassLevel: 3,
    subclasses: [],
}));

const refs = vi.hoisted(() => ({
    ready: true,
    race: null,
    classesById: {} as Record<string, unknown>,
    backgroundsById: {},
    featsById: {},
    spellsById: {},
    feats: [],
    spells: [],
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/lib/api/characters', () => ({
    createDraft: vi.fn(),
    updateDraft: vi.fn(),
    getBackstoryAvailability: vi
        .fn()
        .mockResolvedValue({ available: false, image: false }),
    getDraftPortraitPools: vi.fn().mockResolvedValue({ pools: {} }),
}));
vi.mock('@/lib/hooks/races', () => ({
    useRaces: () => ({ data: [{ name: 'Human' }], isSuccess: true }),
}));
vi.mock('@/systems/d20/hooks/classes', () => ({
    useClassMode: () => ({ enabled: true, pending: false, classes: [wizard] }),
}));
vi.mock('@/lib/hooks/systems', () => ({
    useRuleSystem: () => ({ system: undefined }),
}));
vi.mock('@/lib/hooks/campaigns/rules/useCampaignRules', () => ({
    useCampaignRules: () => ({
        data: parseRules({
            system: { key: 'dnd5e' },
            classes: { enabled: true },
        }),
    }),
    useUpdateCampaignRules: vi.fn(),
}));
vi.mock('@/systems/d20/hooks/hero/useChoiceRefs', () => ({
    useChoiceRefs: () => refs,
}));
vi.mock('@/components/onboarding/OnboardingHint', () => ({
    OnboardingHint: () => null,
}));
vi.mock('@/systems/d20/ui/hero/quiz/board/QuizChoiceBoard', () => ({
    QuizChoiceBoard: () => null,
}));
vi.mock('@/systems/d20/ui/hero/quiz/board/QuizCombatBoard', () => ({
    QuizCombatBoard: () => null,
}));

const skill = (id: string) =>
    screen.queryByRole<HTMLButtonElement>('button', {
        name: new RegExp(`dndSkills\\.${id}`),
    });

const submit = () =>
    fireEvent.click(
        screen.getByRole('button', { name: 'characters.draft.submit' })
    );

describe('class skills in the player quiz', () => {
    beforeEach(() => {
        localStorage.clear();
        refs.classesById = { wizard };
        vi.mocked(updateDraft).mockReset().mockResolvedValue({} as never);
    });

    afterEach(cleanup);

    it('a wizard cannot be sent until both class skills are picked', async () => {
        renderWithConfirm(
            <QueryClientProvider client={new QueryClient()}>
                <PlayerQuizForm
                    campaignId="c1"
                    characterId="h1"
                    initial={{
                        ...emptyDraft('en'),
                        name: 'Elora',
                        race: 'Human',
                        class: 'Wizard',
                        classId: 'wizard',
                    }}
                />
            </QueryClientProvider>
        );

        submit();

        expect(updateDraft).not.toHaveBeenCalled();
        expect(screen.getByRole('alert').textContent).toBe(
            'characterQuiz.missing.skills'
        );
        expect(
            screen.getByText('characterQuiz.q.skills.pickHint')
        ).toBeTruthy();
        expect(skill('athletics')).toBeNull();

        fireEvent.click(skill('arcana')!);
        fireEvent.click(skill('history')!);

        expect(skill('arcana')?.getAttribute('aria-pressed')).toBe('true');
        expect(skill('insight')?.disabled).toBe(true);

        submit();

        await waitFor(() =>
            expect(updateDraft).toHaveBeenCalledWith(
                'c1',
                'h1',
                expect.objectContaining({ classSkills: ['arcana', 'history'] })
            )
        );
    });
});
