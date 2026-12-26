// @vitest-environment happy-dom
import {
    QueryClient,
    QueryClientProvider,
    useMutation,
} from '@tanstack/react-query';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CharacterQuizForm } from '@/components/characters/quiz/CharacterQuizForm';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { CharacterTypeValue } from '@/lib/constants/characters';

const FULL = {
    lineage: true,
    identity: { alignments: true },
    progression: {
        levels: true,
        initiativeRange: () => ({ min: 0, max: 20 }),
    },
    characteristics: { defaults: () => undefined },
};

const state = vi.hoisted(() => ({
    def: {} as Record<string, unknown>,
    columns: new Set<string>(),
    abilityFields: [] as string[],
    members: [] as { id: string; displayName: string; role: string }[],
    mutate: vi.fn(),
    push: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: state.push }),
}));

vi.mock('@/components/quiz/QuizPortraitDialog', () => ({
    QuizPortraitDialog: ({ open }: { open: boolean }) =>
        open ? <div>portrait-dialog</div> : null,
}));

vi.mock('@/components/characters/abilities/CharacterAbilitiesSection', () => ({
    CharacterAbilitiesSection: () => <p>ability fields</p>,
}));

vi.mock('@/components/characters/stats/SystemFormFields', () => ({
    SystemFormFields: () => null,
}));

vi.mock('@/components/systems', () => ({
    systemUiOf: () => ({
        forms: { abilityFields: state.abilityFields },
        StatsFields: ({ part }: { part: string }) => <p>stats {part}</p>,
    }),
}));

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignMembers: () => ({ members: state.members, isLoading: false }),
    useCampaignRules: () => ({ data: {} }),
    useCampaignScales: () => [],
}));

vi.mock('@/lib/hooks/races', () => ({
    useRaces: () => ({ data: [{ id: 'r1', name: 'Elf', icon: null }] }),
}));

vi.mock('@/lib/utils/rules/systems', async (importActual) => ({
    ...(await importActual<object>()),
    ruleSystemOf: () => state.def,
}));

vi.mock('@/lib/utils/rules/systems/stats', async (importActual) => ({
    ...(await importActual<object>()),
    statColumnsOf: () => state.columns,
}));

vi.mock('@/lib/hooks/characters/useCharacters', async (importActual) => ({
    ...(await importActual<object>()),
    useCreateCharacter: () =>
        useMutation({ mutationFn: (data: unknown) => state.mutate(data) }),
}));

beforeEach(() => {
    localStorage.clear();
    state.def = FULL;
    state.columns = new Set(['classes']);
    state.abilityFields = [];
    state.members = [];
    state.mutate = vi.fn().mockResolvedValue({});
    state.push = vi.fn();
});

afterEach(cleanup);

const renderForm = (characterType: CharacterTypeValue = 'npc_hero') =>
    renderWithConfirm(
        <QueryClientProvider client={new QueryClient()}>
            <CharacterQuizForm
                campaignId="c1"
                characterType={characterType}
                system={{ key: 'plain' }}
            />
        </QueryClientProvider>
    );

const type = (question: string, value: string) =>
    fireEvent.change(
        screen.getByRole('textbox', {
            name: `characterQuiz.q.${question}.title`,
        }),
        { target: { value } }
    );

const advanced = () =>
    fireEvent.click(
        screen.getByRole('radio', { name: 'characterQuiz.mode.advanced' })
    );

const stepButtons = () =>
    screen
        .getAllByRole('button')
        .filter((b) => /characterQuiz\.step\./.test(b.textContent ?? ''));

const openStep = (id: string) =>
    fireEvent.click(
        stepButtons().find((b) =>
            b.textContent?.includes(`characterQuiz.step.${id}`)
        )!
    );

const openExtras = () =>
    fireEvent.click(
        screen.getByRole('button', { name: /characterQuiz\.extras\.open/ })
    );

const create = () =>
    fireEvent.click(screen.getByRole('button', { name: 'characterQuiz.create' }));

describe('CharacterQuizForm', () => {
    it('creates a hero with the first race and a typed class', async () => {
        renderForm();
        expect(screen.getByRole('radio', { name: /Elf/ })).toBeChecked();

        type('name', 'Aria');
        create();
        expect(state.mutate).not.toHaveBeenCalled();
        expect(screen.getByRole('alert').textContent).toContain(
            'characterQuiz.missing.class'
        );

        type('class', 'Scout');
        create();

        await waitFor(() =>
            expect(state.push).toHaveBeenCalledWith(
                '/campaigns/c1/dm/characters?type=npc_hero'
            )
        );
        expect(state.mutate.mock.calls[0][0].basicInfo).toMatchObject({
            name: 'Aria',
            race: 'Elf',
            class: 'Scout',
        });
        expect(state.mutate.mock.calls[0][0].combatStats.initiative).toBe(0);
    });

    it('has only the steps the core can draw', () => {
        renderForm();
        advanced();

        expect(stepButtons()).toHaveLength(3);
        expect(stepButtons().map((b) => b.textContent).join()).not.toMatch(
            /combat|choices/
        );
        openStep('abilities');
        expect(screen.getByText('stats first')).toBeTruthy();
        openExtras();
        expect(screen.getByText('stats second')).toBeTruthy();
    });

    it('asks neither race, class nor alignment when the system has none', () => {
        state.def = { ...FULL, lineage: false, identity: { alignments: false } };
        state.columns = new Set();
        renderForm();
        advanced();

        expect(screen.queryByRole('radio', { name: /Elf/ })).toBeNull();
        expect(screen.queryByText('characterQuiz.q.race.title')).toBeNull();
        expect(screen.queryByText('characterQuiz.q.class.title')).toBeNull();
        openExtras();
        expect(
            screen.queryByText('characterQuiz.q.alignment.title')
        ).toBeNull();
        expect(screen.getByText('characterQuiz.q.details.title')).toBeTruthy();
    });

    it.each([
        [[], false],
        [['SomeField'], true],
    ])(
        'shows the ability question only when a module fills it: %j',
        (fields, shown) => {
            state.abilityFields = fields;
            renderForm();
            advanced();
            openStep('abilities');
            openExtras();

            expect(!!screen.queryByText('ability fields')).toBe(shown);
            expect(
                !!screen.queryByText('characterQuiz.q.personalAbility.title')
            ).toBe(shown);
        }
    );

    it('offers the players first and the marked DM last as the owner of a player hero', () => {
        state.members = [
            { id: 'gm', displayName: 'Olha', role: 'dm' },
            { id: 'p1', displayName: 'Anna', role: 'player' },
        ];
        renderForm('player');

        fireEvent.keyDown(
            screen.getByRole('combobox', {
                name: 'characterQuiz.q.controller.title',
            }),
            { key: 'ArrowDown' }
        );

        expect(
            screen.getAllByRole('option').map((o) => o.textContent)
        ).toEqual(['Anna', 'Olha · DM']);
    });

    describe('leaving by the cancel link', () => {
        // the DOM would follow the link and the next test would start on that page
        const stay = (e: Event) => {
            if ((e.target as Element).closest('a')) e.preventDefault();
        };

        beforeEach(() => window.addEventListener('click', stay));

        afterEach(() => window.removeEventListener('click', stay));

        const leave = () =>
            fireEvent.click(
                screen.getByRole('link', { name: /common\.actions\.cancel/ })
            );

        const question = () => screen.queryByText('common.confirm.unsavedTitle');

        it('asks nothing while only the default race is filled in', () => {
            renderForm();
            leave();
            expect(question()).toBeNull();
        });

        it('asks once the DM has typed something', async () => {
            renderForm();
            type('name', 'Aria');
            leave();

            fireEvent.click(await screen.findByText('common.confirm.leave'));
            await waitFor(() =>
                expect(state.push).toHaveBeenCalledWith(
                    '/campaigns/c1/dm/characters'
                )
            );
        });

        it('asks nothing after the hero is created', async () => {
            renderForm();
            type('name', 'Aria');
            type('class', 'Scout');
            create();
            await waitFor(() => expect(state.push).toHaveBeenCalled());

            leave();
            expect(question()).toBeNull();
        });
    });

    it('opens the portrait dialog from the portrait itself', () => {
        renderForm();
        expect(screen.queryByText('portrait-dialog')).toBeNull();
        fireEvent.click(
            screen.getByRole('button', { name: 'characterQuiz.preview.edit' })
        );
        expect(screen.getByText('portrait-dialog')).toBeTruthy();
    });
});
