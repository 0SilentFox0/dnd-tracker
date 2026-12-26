// @vitest-environment happy-dom
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usePlayerDraftForm } from '../usePlayerDraftForm';

import {
    createDraft,
    generateBackstory,
    generateDraftAvatar,
    getDraftPortraitPools,
} from '@/lib/api/characters';
import { ApiError } from '@/lib/api/client';
import { refs } from '@/systems/d20/__tests__/rules/choices/fixtures';
import { emptyDraft } from '@/systems/d20/hooks/hero/draft/form-helpers';
import type { DraftInput } from '@/types/characters';

const push = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

vi.mock('@/lib/api/characters', () => ({
    createDraft: vi.fn(),
    updateDraft: vi.fn(),
    generateBackstory: vi.fn(),
    generateDraftAvatar: vi.fn(),
    getBackstoryAvailability: vi
        .fn()
        .mockResolvedValue({ available: false, image: false }),
    getDraftPortraitPools: vi.fn(),
}));

vi.mock('@/lib/hooks/races', () => ({
    useRaces: () => ({ data: [{ name: 'Люди' }, { name: 'Орки' }] }),
}));

const classMode = vi.hoisted(() => ({
    value: { enabled: false, classes: [] as unknown[], pending: false },
}));

vi.mock('@/systems/d20/hooks/classes', () => ({ useClassMode: () => classMode.value }));

const setup = (initial?: 'generate' | DraftInput, characterId?: string) => {
    const client = new QueryClient();

    const wrapper = ({ children }: { children: ReactNode }) =>
        createElement(QueryClientProvider, { client }, children);

    return renderHook(() => usePlayerDraftForm({ campaignId: 'c1', initial, characterId }), {
        wrapper,
    });
};

describe('usePlayerDraftForm', () => {
    beforeEach(() => {
        vi.stubGlobal('matchMedia', () => ({ matches: true }));
        vi.mocked(getDraftPortraitPools)
            .mockReset()
            .mockResolvedValue({ pools: {} });
    });

    it('class mode: generate.all picks a campaign class and needs no archetype select', () => {
        classMode.value = {
            enabled: true,
            classes: [
                {
                    id: 'k1',
                    name: 'Бард-тест',
                    spellcastingAbility: 'charisma',
                    savingThrows: ['dexterity', 'charisma'],
                },
            ],
            pending: false,
        };

        const { result } = setup();

        act(() => result.current.generate.all());

        expect(result.current.form.classes?.list).toHaveLength(1);
        expect(result.current.form.values).toMatchObject({
            classId: 'k1',
            class: 'Бард-тест',
            charisma: 15,
            dexterity: 14,
            primaryAbility: 'charisma',
        });

        classMode.value = { enabled: false, classes: [], pending: false };
    });

    it('generate.all fills the form with a valid standard array', () => {
        const { result } = setup();

        act(() => result.current.generate.all());

        expect(result.current.form.values.name).not.toBe('');
        expect(['Люди', 'Орки']).toContain(result.current.form.values.race);
        expect(result.current.form.method).toBe('standard');
        expect(result.current.scoreStatus.valid).toBe(true);
    });

    it('auto-generates once with initial=generate after the portrait pools load', async () => {
        const { result } = setup('generate');

        await waitFor(() =>
            expect(result.current.form.values.name).not.toBe('')
        );
    });

    it('editing a submitted rolled draft locks the reroll', () => {
        const rolled = { ...emptyDraft('uk'), method: 'rolled' as const };

        expect(setup(rolled, 'ch1').result.current.form.rollLocked).toBe(true);
        expect(setup(rolled).result.current.form.rollLocked).toBe(false);
        expect(
            setup({ ...rolled, method: 'standard' }, 'ch1').result.current.form
                .rollLocked
        ).toBe(false);
    });

    it('setMethod(pointBuy) resets scores to 8', () => {
        const { result } = setup();

        act(() => result.current.form.setMethod('pointBuy'));

        expect(result.current.form.values.strength).toBe(8);
        expect(result.current.scoreStatus.spent).toBe(0);
    });

    it('standard mode: choosing a taken value swaps it with its holder', () => {
        const { result } = setup();

        const { strength, dexterity } = result.current.form.values;

        act(() => result.current.form.setScore('strength', dexterity));

        expect(result.current.form.values.strength).toBe(dexterity);
        expect(result.current.form.values.dexterity).toBe(strength);
        expect(result.current.scoreStatus.valid).toBe(true);
    });

    it('flags over-budget point-buy', () => {
        const { result } = setup();

        act(() => result.current.form.setMethod('pointBuy'));
        act(() => result.current.form.setScore('strength', 16));

        expect(result.current.scoreStatus.valid).toBe(false);
    });

    describe('generate.portrait', () => {
        it('generate.all includes the avatar once pools are prefetched', async () => {
            vi.mocked(getDraftPortraitPools).mockResolvedValue({
                pools: {
                    Люди: ['https://x/a.webp'],
                    Орки: ['https://x/b.webp'],
                },
            });

            const { result } = setup();

            act(() => result.current.form.set('race', 'Люди'));
            await waitFor(() =>
                expect(result.current.generate.canPortrait).toBe(true)
            );
            act(() => result.current.generate.all());

            expect(result.current.form.values.avatar).toMatch(
                /^https:\/\/x\/[ab]\.webp$/
            );
        });

        it('picks a portrait from the race pool', async () => {
            vi.mocked(getDraftPortraitPools).mockResolvedValue({
                pools: { Люди: ['https://x/a.webp', 'https://x/b.webp'] },
            });

            const { result } = setup();

            act(() => result.current.form.set('race', 'Люди'));
            await waitFor(() =>
                expect(result.current.generate.canPortrait).toBe(true)
            );
            await waitFor(() => {
                act(() => result.current.generate.portrait());
                expect(result.current.form.values.avatar).toMatch(
                    /^https:\/\/x\/[ab]\.webp$/
                );
            });
        });

        it('empty pool leaves the avatar unchanged', async () => {
            vi.mocked(getDraftPortraitPools).mockResolvedValue({ pools: {} });

            const { result } = setup();

            act(() => result.current.form.set('avatar', 'https://x/own.png'));
            act(() => result.current.form.set('race', 'Люди'));
            await waitFor(() =>
                expect(getDraftPortraitPools).toHaveBeenCalled()
            );
            expect(result.current.generate.canPortrait).toBe(false);
            act(() => result.current.generate.portrait());

            expect(result.current.form.values.avatar).toBe('https://x/own.png');
        });
    });

    it('submit prunes picks of a previous race before sending', async () => {
        classMode.value = { enabled: false, classes: [], pending: false };
        vi.mocked(createDraft).mockResolvedValue({} as never);

        const { result } = setup();

        act(() => result.current.form.set('race', 'Люди'));
        act(() =>
            result.current.choices.set({
                raceChoices: {
                    'old-race-choice': [{ id: 'x' }],
                    'elven-lineage': [{ id: 'drow' }],
                    'keen-senses': [{ id: 'insight' }],
                },
                feats: [],
                classes: [],
            })
        );
        act(() => result.current.submit.run(refs));

        await waitFor(() => expect(createDraft).toHaveBeenCalled());
        expect(
            vi.mocked(createDraft).mock.calls[0][1].choices?.raceChoices
        ).toEqual({
            'elven-lineage': [{ id: 'drow' }],
            'keen-senses': [{ id: 'insight' }],
        });
    });

    it('successful submit sets isSuccess and does not navigate', async () => {
        classMode.value = { enabled: false, classes: [], pending: false };
        vi.mocked(createDraft).mockResolvedValue({} as never);
        push.mockClear();

        const { result } = setup();

        act(() => result.current.form.set('race', 'Люди'));
        act(() => result.current.submit.run());

        await waitFor(() => expect(result.current.submit.isSuccess).toBe(true));
        expect(push).not.toHaveBeenCalled();
    });

    it('submit with an open choice returns choiceIssues and does not call the API', () => {
        classMode.value = { enabled: false, classes: [], pending: false };
        vi.mocked(createDraft).mockClear();

        const { result } = setup();

        act(() => result.current.form.set('race', 'Люди'));
        act(() => result.current.submit.run(refs));

        expect(result.current.submit.choiceIssues.map((i) => i.path)).toEqual([
            'raceChoices.elven-lineage',
            'raceChoices.keen-senses',
        ]);
        result.current.submit.choiceIssues.forEach((i) => {
            expect(i.message).toContain('choices.validation.incomplete');
            expect(i.message).not.toContain('errors.');
        });
        expect(result.current.submit.error).toBe(
            'characters.draft.choicesIncomplete'
        );

        act(() =>
            result.current.choices.set({
                ...result.current.choices.data,
                raceChoices: { 'elven-lineage': [{ id: 'drow' }] },
            })
        );

        expect(result.current.submit.choiceIssues).toEqual([]);
        expect(result.current.submit.error).toBeNull();
        expect(createDraft).not.toHaveBeenCalled();
    });

    it('submit без раси дає ключ помилки й не викликає API', () => {
        classMode.value = { enabled: false, classes: [], pending: false };
        vi.mocked(createDraft).mockClear();

        const { result } = setup();

        act(() => result.current.form.set('race', ''));
        act(() => result.current.submit.run());

        expect(result.current.submit.error).toBe(
            'characters.draft.raceRequired'
        );
        expect(createDraft).not.toHaveBeenCalled();
    });
    describe('400 with Zod issues', () => {
        const fail = async (issues: unknown[]) => {
            classMode.value = { enabled: false, classes: [], pending: false };
            vi.mocked(createDraft).mockRejectedValue(
                new ApiError('name: bad', 400, '/x', { error: 'bad', issues })
            );

            const { result } = setup();

            act(() => result.current.form.set('race', 'Люди'));
            act(() => result.current.submit.run());

            await waitFor(() => expect(createDraft).toHaveBeenCalled());
            await waitFor(() =>
                expect(result.current.submit.error).toBeTruthy()
            );

            return result;
        };

        it('plain Zod issues leave no choice highlights', async () => {
            const result = await fail([
                { path: ['name'], code: 'too_small', message: 'short' },
            ]);

            expect(result.current.submit.choiceIssues).toEqual([]);
            expect(result.current.submit.error).toContain('name');
        });

        it('keeps only choice issues in a mixed list', async () => {
            const result = await fail([
                { path: ['name'], code: 'too_small', message: 'short' },
                {
                    path: 'raceChoices.x',
                    code: 'CHOICE_INCOMPLETE',
                    message: 'm',
                },
            ]);

            const { choiceIssues } = result.current.submit;

            expect(choiceIssues.map((i) => i.path)).toEqual(['raceChoices.x']);
            expect(choiceIssues[0].message).toContain(
                'choices.validation.incomplete'
            );
        });
    });
});

const deferred = <T>() => {
    let resolve!: (value: T) => void;

    const promise = new Promise<T>((r) => (resolve = r));

    return { promise, resolve };
};

describe('usePlayerDraftForm: an AI answer and what was typed while waiting', () => {
    beforeEach(() => {
        vi.stubGlobal('matchMedia', () => ({ matches: true }));
        vi.mocked(getDraftPortraitPools)
            .mockReset()
            .mockResolvedValue({ pools: {} });
    });

    it('keeps a typed backstory, still takes the goals', async () => {
        const answer = deferred<never>();

        vi.mocked(generateBackstory).mockReturnValue(answer.promise);

        const { result } = setup();

        act(() => result.current.ai.run());
        act(() => result.current.form.set('background', 'my own words'));
        await act(async () =>
            answer.resolve({
                background: 'AI story',
                goals: [{ text: 'g', kind: 'main' }],
            } as never)
        );

        await waitFor(() =>
            expect(result.current.form.values.goals).toHaveLength(1)
        );
        expect(result.current.form.values.background).toBe('my own words');
    });

    it('keeps a portrait set while the AI one was drawn', async () => {
        const answer = deferred<never>();

        vi.mocked(generateDraftAvatar).mockReturnValue(answer.promise);

        const { result } = setup();

        act(() => result.current.ai.avatar.run());
        act(() => result.current.form.set('avatar', 'https://x/own.png'));
        await act(async () =>
            answer.resolve({ url: 'https://x/ai.png' } as never)
        );

        await waitFor(() => expect(result.current.ai.avatar.isPending).toBe(false));
        expect(result.current.form.values.avatar).toBe('https://x/own.png');
    });
});
