// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    act,
    cleanup,
    fireEvent,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PlayerQuizForm } from '../PlayerQuizForm';

import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { updateDraft } from '@/lib/api/characters';
import { ApiError } from '@/lib/api/client';
import {
    elf,
    refs,
} from '@/systems/d20/__tests__/rules/choices/fixtures';
import { emptyDraft } from '@/systems/d20/hooks/hero/draft/form-helpers';
import type { DraftInput } from '@/types/characters';

const fighter = vi.hoisted(() => ({
    id: 'fighter',
    name: 'Fighter',
    icon: null,
    color: null,
    hitDie: 10,
    savingThrows: [],
    proficiencies: { armor: [], weapons: [], tools: [] },
    skillChoices: { count: 0, from: [] },
    caster: 'none',
    spellcastingAbility: null,
    features: [],
    subclassLevel: null,
    subclasses: [],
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
    useRaces: () => ({
        data: [{ name: 'Elf' }, { name: 'Human' }],
        isSuccess: true,
    }),
}));
vi.mock('@/systems/d20/hooks/classes', () => ({
    useClassMode: () => ({
        enabled: true,
        pending: false,
        classes: [fighter],
    }),
}));
vi.mock('@/lib/hooks/systems', () => ({
    useRuleSystem: () => ({ system: undefined }),
}));
vi.mock('@/systems/d20/hooks/hero/useChoiceRefs', () => ({
    useChoiceRefs: (_: string, race: string) => ({
        ...refs,
        ready: true,
        feats: [],
        spells: [],
        featsById: {},
        backgroundsById: {},
        classesById: { fighter },
        race: race === 'Elf' ? elf : null,
    }),
}));
vi.mock('@/systems/d20/hooks/hero/quiz/useSkillLedger', () => ({
    useSkillLedger: () => ({ view: null }),
}));
vi.mock('@/components/onboarding/OnboardingHint', () => ({
    OnboardingHint: () => null,
}));
vi.mock('@/systems/d20/ui/hero/quiz/board/QuizChoiceBoard', () => ({
    QuizChoiceBoard: () => <div data-testid="choices" />,
}));
vi.mock('@/systems/d20/ui/hero/quiz/board/QuizCombatBoard', () => ({
    QuizCombatBoard: () => null,
}));

const draft: DraftInput = {
    ...emptyDraft('en'),
    name: 'Aria',
    race: 'Elf',
    class: 'Fighter',
    classId: 'fighter',
    background: 'Once upon a time',
};

const show = () =>
    renderWithConfirm(
        <QueryClientProvider client={new QueryClient()}>
            <PlayerQuizForm
                campaignId="c1"
                characterId="h1"
                initial={draft}
            />
        </QueryClientProvider>
    );

const click = (name: string) =>
    fireEvent.click(screen.getByRole('button', { name }));

const submit = () => click('characters.draft.submit');

const step = (id: string) =>
    fireEvent.click(
        screen.getByRole('button', { name: new RegExp(`step\\.${id}`) })
    );

const onChoices = () => screen.queryByTestId('choices') !== null;

describe('PlayerQuizForm with the real draft form', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.mocked(updateDraft).mockReset().mockResolvedValue({} as never);
    });

    afterEach(cleanup);

    it('prefills an edited draft', () => {
        show();

        expect(
            screen.getByRole('textbox', { name: 'characterQuiz.q.name.title' })
        ).toHaveValue('Aria');
        expect(screen.getByRole('radio', { name: 'Elf' })).toBeChecked();

        step('story');
        fireEvent.click(
            screen.getByRole('button', { name: /^heroStory\.biography/ })
        );

        expect(
            screen.getByRole('textbox', { name: 'characters.draft.biography' })
        ).toHaveValue('Once upon a time');
    });

    it('jumps to the choices on every failed submit with a single alert', () => {
        show();
        submit();

        expect(onChoices()).toBe(true);
        expect(
            screen.getAllByRole('alert').map((el) => el.textContent)
        ).toEqual(['characterQuiz.missing.choices']);

        step('story');
        expect(onChoices()).toBe(false);

        submit();

        expect(onChoices()).toBe(true);
        expect(updateDraft).not.toHaveBeenCalled();
    });

    it('sends the draft once a race switch removes the open choice', async () => {
        show();
        submit();
        step('basics');
        fireEvent.click(screen.getByRole('radio', { name: 'Human' }));
        submit();

        await waitFor(() =>
            expect(updateDraft).toHaveBeenCalledWith(
                'c1',
                'h1',
                expect.objectContaining({ race: 'Human' })
            )
        );
        expect(
            await screen.findByText('characterQuiz.submitted.title')
        ).toBeTruthy();
    });

    it('a server CHOICE_INCOMPLETE jumps to the choices and can be resent', async () => {
        vi.mocked(updateDraft).mockRejectedValue(
            new ApiError('incomplete', 400, '/x', {
                error: 'incomplete',
                issues: [
                    {
                        path: 'classes.fighter.x',
                        code: 'CHOICE_INCOMPLETE',
                        message: 'm',
                    },
                ],
            })
        );
        show();
        fireEvent.click(screen.getByRole('radio', { name: 'Human' }));
        submit();

        await waitFor(() => expect(onChoices()).toBe(true));
        expect(screen.getAllByRole('alert')).toHaveLength(1);

        step('story');
        await act(async () => submit());

        await waitFor(() => expect(updateDraft).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(onChoices()).toBe(true));
    });
});

const part = (id: string) =>
    fireEvent.click(
        screen.getByRole('button', {
            name: new RegExp(`^heroStory\\.${id}`),
        })
    );

const answer = (id: string, value: string) =>
    fireEvent.change(
        screen.getByRole('textbox', { name: `heroStory.questions.${id}` }),
        { target: { value } }
    );

const guarded = () => {
    const event = new Event('beforeunload', { cancelable: true });

    window.dispatchEvent(event);

    return event.defaultPrevented;
};

describe('PlayerQuizForm story step', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.mocked(updateDraft).mockReset().mockResolvedValue({} as never);
    });

    afterEach(cleanup);

    const open = () => {
        show();
        fireEvent.click(screen.getByRole('radio', { name: 'Human' }));
        step('story');
    };

    const sent = async () => {
        await waitFor(() => expect(updateDraft).toHaveBeenCalledTimes(1));

        return vi.mocked(updateDraft).mock.calls[0][2];
    };

    it('sends the composed goals without leaving the part, the saved biography kept', async () => {
        open();
        part('blocks.self');
        answer('secret', 'S');
        submit();

        const body = await sent();

        expect(body.background).toBe('Once upon a time');
        expect(body.goals).toEqual([{ text: 'S', kind: 'secret' }]);
    });

    it('rolls the looks and opens the biography with them', async () => {
        open();
        part('blocks.appearance');

        for (const q of ['age', 'height', 'eyes', 'hair'])
            fireEvent.click(
                screen.getByRole('button', {
                    name: `heroStory.roll heroStory.questions.${q}`,
                })
            );
        fireEvent.keyDown(window, { key: 'Escape' });

        const value = (q: string) =>
            (
                screen.getByLabelText(
                    `heroStory.questions.${q}`
                ) as HTMLTextAreaElement
            ).value;

        expect(Number(value('age'))).toBeGreaterThanOrEqual(19);
        expect(Number(value('age'))).toBeLessThanOrEqual(46);
        expect(Number(value('height'))).toBeGreaterThanOrEqual(155);
        expect(Number(value('height'))).toBeLessThanOrEqual(201);
        expect(value('eyes')).toContain('heroColours.colours.');
        expect(value('hair')).toContain('heroColours.hairColours.');
        part('biography');
        fireEvent.click(
            screen.getByRole('button', { name: 'heroStory.replace' })
        );
        submit();

        const [first] = ((await sent()).background ?? '').split('\n\n');

        expect(first).toContain('heroStory.sentences.age');
        expect(first).toContain('heroStory.sentences.hair');
    });

    it('composes the biography into an emptied field only', async () => {
        open();
        part('biography');
        fireEvent.click(
            screen.getByRole('button', { name: 'heroStory.rollAll' })
        );

        expect(
            screen.getByRole('textbox', { name: 'characters.draft.biography' })
        ).toHaveValue('Once upon a time');
        expect(
            screen.getByRole('button', { name: 'heroStory.replace' })
        ).toBeTruthy();
    });

    it('treats a story answer of a saved draft as unsent work', () => {
        show();

        expect(guarded()).toBe(false);

        step('story');
        answer('origin', 'X');

        expect(guarded()).toBe(true);
    });
});
