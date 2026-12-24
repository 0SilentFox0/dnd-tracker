// @vitest-environment happy-dom
import {
    QueryClient,
    QueryClientProvider,
    useMutation,
} from '@tanstack/react-query';
import {
    act,
    cleanup,
    fireEvent,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CharacterQuizForm } from '@/components/characters/quiz/CharacterQuizForm';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { CharacterTypeValue } from '@/lib/constants/characters';

const state = vi.hoisted(() => ({
    races: [] as { id: string; name: string; icon: null }[],
    classes: [] as Record<string, unknown>[],
    classesEnabled: null as boolean | null,
    archetypes: [] as { value: string; label: string }[],
    lineage: true,
    columns: new Set<string>(['classes']),
    hasUi: true,
    members: [] as { id: string; displayName: string; role: string }[],
    mutate: vi.fn(),
    push: vi.fn(),
}));

const klass = (id: string, name: string, saves: string[], spell?: string) => ({
    id,
    name,
    icon: null,
    color: null,
    hitDie: 10,
    savingThrows: saves,
    proficiencies: { armor: [], weapons: [], tools: [] },
    skillChoices: { count: 2, from: [] },
    caster: spell ? 'full' : 'none',
    spellcastingAbility: spell ?? null,
    features: [],
    subclassLevel: null,
    subclasses: [],
});

vi.mock('@/lib/hooks/artifacts', () => ({
    useArtifactRefs: () => ({ data: [] }),
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: state.push }),
}));

vi.mock('@/systems/d20/ui/hero/quiz/QuizBackgroundCreate', () => ({
    QuizBackgroundCreate: () => null,
}));

vi.mock('@/components/quiz/QuizPortraitDialog', () => ({
    QuizPortraitDialog: ({ open }: { open: boolean }) =>
        open ? <div>portrait-dialog</div> : null,
}));

vi.mock('@/components/characters/abilities/CharacterAbilitiesSection', () => ({
    CharacterAbilitiesSection: () => null,
}));

vi.mock('@/components/characters/stats/SystemFormFields', () => ({
    SystemFormFields: () => null,
}));

vi.mock('@/components/systems', () => ({
    systemUiOf: () =>
        state.hasUi
            ? {
                  hideProgression: false,
                  StatsFields: ({
                      bindings,
                  }: {
                      bindings: {
                          abilityScores: {
                              set: (k: string, v: number) => void;
                          };
                      };
                  }) => (
                      <button
                          type="button"
                          onClick={() => bindings.abilityScores.set('strength', 18)}
                      >
                          set-str
                      </button>
                  ),
              }
            : undefined,
}));

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignMembers: () => ({ members: state.members, isLoading: false }),
    useCampaignRules: () => ({ data: undefined }),
}));

vi.mock('@/lib/hooks/races', () => ({
    useRaces: () => ({ data: state.races }),
}));

vi.mock('@/systems/d20/hooks/classes', () => ({
    useClassMode: () => ({
        enabled: state.classesEnabled ?? state.classes.length > 0,
        pending: false,
        classes: state.classes,
        byId: Object.fromEntries(state.classes.map((c) => [c.id, c])),
    }),
}));

vi.mock('@/lib/hooks/systems', () => ({
    useCampaignSystem: () => ({
        def: {
            lineage: state.lineage,
            identity: { alignments: false },
            characteristics: { defaults: () => undefined },
        },
        system: { key: 'd20', modules: [] },
    }),
}));

vi.mock('@/lib/utils/rules/systems/stats', () => ({
    statColumnsOf: () => state.columns,
}));

vi.mock('@/lib/hooks/characters', async (importActual) => ({
    ...(await importActual<object>()),
    useCreateCharacter: () =>
        useMutation({ mutationFn: (data: unknown) => state.mutate(data) }),
}));

vi.mock('@/systems/d20/hooks/hero', async (importActual) => ({
    ...(await importActual<object>()),
    useChoiceRefs: () => ({
        ready: false,
        race: null,
        classesById: {},
        featsById: {},
        spellsById: {},
        feats: [],
        spells: [],
    }),
    useOpenSpellPicks: () => 0,
    useSkillLedger: () => ({ view: null }),
}));

beforeEach(() => {
    localStorage.clear();
    state.races = [{ id: 'r1', name: 'Elf', icon: null }];
    state.classes = [
        klass('fighter', 'Fighter', ['strength', 'constitution']),
        klass('wizard', 'Wizard', ['intelligence', 'wisdom'], 'intelligence'),
    ];
    state.lineage = true;
    state.columns = new Set(['classes']);
    state.hasUi = true;
    state.classesEnabled = null;
    state.archetypes = [];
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
                systemKey="d20"
            />
        </QueryClientProvider>
    );

const typeName = (value = 'Aria') =>
    fireEvent.change(
        screen.getByRole('textbox', { name: 'characterQuiz.q.name.title' }),
        { target: { value } }
    );

const pick = (name: RegExp) =>
    fireEvent.click(screen.getByRole('radio', { name }));

const next = () =>
    fireEvent.click(
        screen.getByRole('button', { name: 'characterQuiz.continue' })
    );

const extrasButton = () =>
    screen.queryByRole('button', { name: /characterQuiz\.extras\.open/ });

const openExtras = () => fireEvent.click(extrasButton()!);

const closeExtras = () =>
    fireEvent.keyDown(document.activeElement ?? document.body, {
        key: 'Escape',
    });

const create = () =>
    fireEvent.click(screen.getByRole('button', { name: 'characterQuiz.create' }));

const scores = () =>
    screen.getAllByTestId('quiz-score').map((n) => n.textContent ?? '');

describe('CharacterQuizForm', () => {
    it('creates a hero once name, race and class are filled', async () => {
        renderForm();

        const button = () =>
            screen.getByRole('button', { name: 'characterQuiz.create' });

        expect(button()).toHaveAttribute('aria-disabled', 'true');
        expect(button()).toHaveAttribute('title', 'characterQuiz.missing.name');

        typeName();
        pick(/Elf/);
        pick(/Fighter/);
        expect(button()).not.toHaveAttribute('aria-disabled');
        create();

        await waitFor(() => expect(state.mutate).toHaveBeenCalledTimes(1));
        expect(state.mutate.mock.calls[0][0].basicInfo.name).toBe('Aria');
    });

    it('keeps the button busy after success, until the hero list opens', async () => {
        renderForm();
        typeName();
        create();

        await waitFor(() => expect(state.push).toHaveBeenCalledTimes(1));
        await act(async () => {});

        expect(
            screen.getByRole('button', { name: 'common.actions.creating' })
        ).toBeDisabled();
        expect(
            screen.queryByRole('button', { name: 'characterQuiz.create' })
        ).toBeNull();
    });

    it('opens the button again after a refusal', async () => {
        state.mutate = vi.fn().mockRejectedValue(new Error('refused'));
        renderForm();
        typeName();
        create();

        expect(await screen.findByText('refused')).toBeTruthy();
        expect(
            screen.getByRole('button', { name: 'characterQuiz.create' })
        ).toBeEnabled();
        expect(state.push).not.toHaveBeenCalled();
    });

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

    it('starts with the first race and class, so every step is there from the start', () => {
        renderForm();
        expect(screen.getByRole('radio', { name: /Elf/ })).toBeChecked();
        expect(screen.getByRole('radio', { name: /Fighter/ })).toBeChecked();
        expect(
            screen.getByRole('button', { name: /characterQuiz\.step\.choices/ })
        ).toBeTruthy();
    });

    it('sends the user to the basics step and flags the empty name', () => {
        renderForm();
        next();
        next();
        expect(
            screen
                .getByRole('button', { name: /characterQuiz\.step\.basics/ })
                .getAttribute('aria-current')
        ).toBeNull();

        create();

        expect(
            screen
                .getByRole('button', { name: /characterQuiz\.step\.basics/ })
                .getAttribute('aria-current')
        ).toBe('step');
        expect(
            screen
                .getByRole('textbox', { name: 'characterQuiz.q.name.title' })
                .getAttribute('aria-invalid')
        ).toBe('true');
        expect(state.mutate).not.toHaveBeenCalled();
    });

    it('shows the empty label and blocks create when the campaign has no races', () => {
        state.races = [];
        renderForm();
        typeName();

        expect(screen.getByText('characterQuiz.missing.race')).toBeTruthy();
        pick(/Fighter/);
        create();
        expect(state.mutate).not.toHaveBeenCalled();
    });

    it('recommends scores on class pick and keeps a manual score afterwards', () => {
        renderForm();
        fireEvent.click(screen.getByRole('radio', { name: 'characterQuiz.mode.advanced' }));

        const byFirstClass = scores();

        pick(/Wizard/);
        expect(scores()).not.toEqual(byFirstClass);

        fireEvent.click(
            screen.getByRole('button', {
                name: /characterQuiz\.step\.abilities/,
            })
        );
        fireEvent.click(screen.getByRole('button', { name: 'set-str' }));
        fireEvent.click(
            screen.getByRole('button', { name: /characterQuiz\.step\.basics/ })
        );
        pick(/Fighter/);

        expect(within(screen.getAllByTestId('quiz-score')[0]).getByText('18')).toBeTruthy();
    });

    it('has no race or class tiles and no empty steps for a system without lineage and classes', () => {
        state.lineage = false;
        state.columns = new Set();
        state.hasUi = false;
        state.classes = [];
        renderForm();

        expect(screen.queryByRole('radio', { name: /Elf/ })).toBeNull();
        expect(screen.queryByText('characterQuiz.q.race.title')).toBeNull();
        expect(screen.queryByText('characterQuiz.q.class.title')).toBeNull();

        const steps = screen
            .getAllByRole('button')
            .filter((b) => /characterQuiz\.step\./.test(b.textContent ?? ''))
            .map((b) => b.textContent);

        expect(steps).toHaveLength(2);
        expect(steps.join()).not.toMatch(/combat|choices/);
    });

    it('blocks create with a reason when classes are enabled but the catalog is empty', () => {
        state.classesEnabled = true;
        state.classes = [];
        renderForm();
        typeName();
        pick(/Elf/);

        expect(screen.getByText('characterQuiz.missing.class')).toBeTruthy();

        create();
        expect(state.mutate).not.toHaveBeenCalled();
        expect(screen.getByRole('alert').textContent).toContain(
            'characterQuiz.missing.class'
        );
    });

    it('keeps the level and subclass set in Details in class mode', async () => {
        state.classes = [
            {
                ...klass('fighter', 'Fighter', ['strength', 'constitution']),
                subclassLevel: 3,
                subclasses: [{ id: 'champion', name: 'Champion', features: [] }],
            },
        ];
        renderForm();
        fireEvent.click(
            screen.getByRole('radio', { name: 'characterQuiz.mode.advanced' })
        );
        typeName();
        pick(/Elf/);
        pick(/Fighter/);
        openExtras();

        const subclass = () =>
            screen.getByRole('combobox', {
                name: 'characters.form.classes.subclass',
            });

        expect(subclass()).toBeDisabled();

        const up = screen.getByRole('button', { name: 'characterQuiz.level.up' });

        fireEvent.click(up);
        fireEvent.click(up);
        fireEvent.keyDown(subclass(), { key: 'ArrowDown' });
        fireEvent.click(screen.getByRole('option', { name: 'Champion' }));
        closeExtras();
        create();

        await waitFor(() => expect(state.mutate).toHaveBeenCalledTimes(1));

        const [entry] = state.mutate.mock.calls[0][0].basicInfo.classes;

        expect(entry).toMatchObject({
            classId: 'fighter',
            level: 3,
            subclassId: 'champion',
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

    it('lets quick mode set the core scores', () => {
        renderForm();
        fireEvent.click(
            screen.getByRole('button', {
                name: /characterQuiz\.step\.abilities/,
            })
        );
        fireEvent.click(screen.getByRole('button', { name: 'set-str' }));

        expect(
            within(screen.getAllByTestId('quiz-score')[0]).getByText('18')
        ).toBeTruthy();
    });

    it('shows the reason in the footer when create is blocked', () => {
        state.races = [];
        renderForm();
        typeName();
        pick(/Fighter/);
        create();

        expect(
            screen
                .getAllByRole('alert')
                .some((a) => a.textContent?.includes('characterQuiz.missing.race'))
        ).toBe(true);
    });

    it('shows details only in advanced mode and keeps the typed name when switching', () => {
        renderForm();
        typeName('Bran');

        const nameValue = () =>
            (
                screen.getByRole('textbox', {
                    name: 'characterQuiz.q.name.title',
                }) as HTMLInputElement
            ).value;

        const toQuick = () =>
            fireEvent.click(
                screen.getByRole('radio', { name: 'characterQuiz.mode.quick' })
            );

        expect(extrasButton()).toBeNull();

        fireEvent.click(
            screen.getByRole('radio', { name: 'characterQuiz.mode.advanced' })
        );
        openExtras();
        expect(screen.getByText('characterQuiz.q.details.title')).toBeTruthy();
        closeExtras();

        toQuick();
        expect(extrasButton()).toBeNull();
        expect(nameValue()).toBe('Bran');
    });

    it.each(['quick', 'advanced'] as const)(
        'Continue always opens the next %s stepper item',
        (mode) => {
            state.classes = [klass('fighter', 'Fighter', ['str'])];
            renderForm();

            if (mode === 'advanced')
                fireEvent.click(
                    screen.getByRole('radio', {
                        name: 'characterQuiz.mode.advanced',
                    })
                );

            const items = () =>
                Array.from(
                    screen
                        .getByRole('navigation', {
                            name: 'characterQuiz.stepper.label',
                        })
                        .querySelectorAll('button')
                );

            const current = () =>
                items().findIndex(
                    (b) => b.getAttribute('aria-current') === 'step'
                );

            for (let i = 1; i < items().length; i += 1) {
                next();
                expect(current()).toBe(i);
            }

            expect(
                screen.queryByRole('button', {
                    name: 'characterQuiz.continue',
                })
            ).toBeNull();
        }
    );
});
