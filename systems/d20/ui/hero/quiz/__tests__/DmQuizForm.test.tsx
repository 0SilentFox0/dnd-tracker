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

import { DmQuizForm } from '../DmQuizForm';

import '@/lib/test/install-systems';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { CharacterTypeValue } from '@/lib/constants/characters';

const state = vi.hoisted(() => ({
    races: [] as { id: string; name: string; icon: null }[],
    classes: [] as Record<string, unknown>[],
    classesEnabled: null as boolean | null,
    openSpells: 0,
    backgrounds: {} as Record<string, unknown>,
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

vi.mock('@/components/characters/abilities/CharacterAbilitiesSection', () => ({
    CharacterAbilitiesSection: () => null,
}));

vi.mock('@/components/characters/stats/SystemFormFields', () => ({
    SystemFormFields: () => null,
}));

vi.mock('@/components/systems', () => ({
    systemUiOf: () => ({
        StatsFields: ({
            bindings,
        }: {
            bindings: {
                abilityScores: { set: (k: string, v: number) => void };
            };
        }) => (
            <button
                type="button"
                onClick={() => bindings.abilityScores.set('strength', 18)}
            >
                set-str
            </button>
        ),
    }),
}));

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignScales: () => [],
    useCampaignMembers: () => ({ members: [], isLoading: false }),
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

vi.mock('@/lib/hooks/characters/useCharacters', async (importActual) => ({
    ...(await importActual<object>()),
    useCreateCharacter: () =>
        useMutation({ mutationFn: (data: unknown) => state.mutate(data) }),
}));

vi.mock('@/systems/d20/hooks/hero/useChoiceRefs', () => ({
    useChoiceRefs: () => ({
        ready: false,
        race: null,
        classesById: {},
        featsById: {},
        spellsById: {},
        backgroundsById: state.backgrounds,
        feats: [],
        spells: [],
    }),
}));

vi.mock('@/systems/d20/hooks/hero/quiz/useOpenSpellPicks', () => ({
    useOpenSpellPicks: () => state.openSpells,
}));

vi.mock('@/systems/d20/hooks/hero/quiz/useSkillLedger', () => ({
    useSkillLedger: () => ({ view: null }),
}));

beforeEach(() => {
    localStorage.clear();
    state.races = [{ id: 'r1', name: 'Elf', icon: null }];
    state.classes = [
        klass('fighter', 'Fighter', ['strength', 'constitution']),
        klass('wizard', 'Wizard', ['intelligence', 'wisdom'], 'intelligence'),
    ];
    state.classesEnabled = null;
    state.openSpells = 0;
    state.backgrounds = {};
    state.mutate = vi.fn().mockResolvedValue({});
    state.push = vi.fn();
});

afterEach(cleanup);

const TYPE: CharacterTypeValue = 'npc_hero';

const renderForm = () =>
    renderWithConfirm(
        <QueryClientProvider client={new QueryClient()}>
            <DmQuizForm
                campaignId="c1"
                characterType={TYPE}
                system={{ key: 'dnd5e' }}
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

describe('DmQuizForm', () => {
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

    it('tells about the skipped kit and the open spells before the hero list opens', async () => {
        state.openSpells = 2;
        state.mutate = vi.fn().mockResolvedValue({ kitSkipped: ['Rope'] });
        renderForm();
        typeName();
        create();

        expect(await screen.findByText(/choices\.kit\.skipped/)).toBeTruthy();
        expect(screen.getByText(/choices\.kit\.openSpells/)).toBeTruthy();
        expect(state.push).not.toHaveBeenCalled();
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

    it('asks the subrace of a race with variants, before the alignment', async () => {
        state.races = [
            {
                id: 'r1',
                name: 'Elf',
                icon: null,
                choices: [
                    { lineage: true, options: [{ name: 'High' }, { name: 'Wood' }] },
                ],
            } as (typeof state.races)[number],
        ];
        renderForm();
        fireEvent.click(
            screen.getByRole('radio', { name: 'characterQuiz.mode.advanced' })
        );
        typeName();
        openExtras();

        const titles = screen
            .getAllByText(/characterQuiz\.q\.(subrace|alignment|details)\.title/)
            .map((n) => n.textContent);

        expect(titles[0]).toBe('characterQuiz.q.subrace.title');

        fireEvent.click(screen.getByRole('radio', { name: /Wood/ }));
        closeExtras();
        create();

        await waitFor(() => expect(state.mutate).toHaveBeenCalledTimes(1));
        expect(state.mutate.mock.calls[0][0].basicInfo.subrace).toBe('Wood');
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

const toStory = () =>
    fireEvent.click(
        screen.getByRole('button', { name: /characterQuiz\.step\.story/ })
    );

const part = (id: string) =>
    fireEvent.click(
        screen.getByRole('button', {
            name: new RegExp(`^heroStory\\.${id}`),
        })
    );

const write = (name: string, value: string) =>
    fireEvent.change(screen.getByRole('textbox', { name }), {
        target: { value },
    });

const answer = (id: string, value: string) =>
    write(`heroStory.questions.${id}`, value);

const biography = () =>
    screen.getByRole<HTMLTextAreaElement>('textbox', {
        name: 'characters.draft.biography',
    });

const sent = async () => {
    await waitFor(() => expect(state.mutate).toHaveBeenCalledTimes(1));

    return state.mutate.mock.calls[0][0].basicInfo;
};

describe('DmQuizForm story step', () => {
    it('is the last step, in quick mode too', () => {
        renderForm();

        const steps = screen.getAllByRole('button', {
            name: /characterQuiz\.step\./,
        });

        expect(steps.at(-1)?.textContent).toContain('characterQuiz.step.story');
    });

    it('sends the composed biography when Create is pressed without leaving the part', async () => {
        renderForm();
        typeName();
        toStory();
        answer('origin', 'X');
        create();

        expect((await sent()).background).toContain(
            'heroStory.sentences.origin'
        );
    });

    it('sends ambitions and the secret as goals, not as biography', async () => {
        renderForm();
        typeName();
        toStory();
        part('blocks.self');
        answer('secret', 'S');
        answer('ambitionLong', 'L');
        create();

        const info = await sent();

        expect(info.goals).toEqual([
            { text: 'L', kind: 'main' },
            { text: 'S', kind: 'secret' },
        ]);
        expect(info.background ?? '').toBe('');
    });

    it('leaves the biography empty when a background is picked', async () => {
        state.backgrounds = {
            b1: {
                id: 'b1',
                name: 'Criminal',
                skillProficiencies: [],
                choices: [],
            },
        };
        renderForm();
        typeName();
        fireEvent.keyDown(
            screen.getByRole('combobox', {
                name: 'characterQuiz.q.background.placeholder',
            }),
            { key: 'ArrowDown' }
        );
        fireEvent.click(screen.getByRole('option', { name: 'Criminal' }));
        create();

        const info = await sent();

        expect(info.background ?? '').toBe('');
        expect(info.goals).toBeUndefined();
    });

    it('rolls the looks and opens the biography with them', async () => {
        renderForm();
        typeName();
        toStory();
        answer('origin', 'X');
        part('blocks.appearance');
        fireEvent.click(
            screen.getByRole('button', { name: 'heroStory.rollAll' })
        );
        part('blocks.appearance');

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
        create();

        const [first] = ((await sent()).background ?? '').split('\n\n');

        expect(first).toContain('heroStory.sentences.age');
        expect(first).toContain('heroStory.sentences.hair');
        expect(first).not.toContain('heroStory.sentences.origin');
    });

    it('keeps a hand-typed biography and offers the story instead', async () => {
        renderForm();
        typeName();
        toStory();
        answer('origin', 'X');
        part('biography');
        write('characters.draft.biography', 'mine');
        part('blocks.origin');
        answer('origin', 'Y');
        part('biography');

        expect(biography()).toHaveValue('mine');
        expect(
            screen.getByRole('button', { name: 'heroStory.replace' })
        ).toBeTruthy();

        create();

        expect((await sent()).background).toBe('mine');
    });

    it('does not bring back a goal removed by hand', async () => {
        renderForm();
        typeName();
        toStory();
        part('blocks.self');
        answer('secret', 'S');
        part('biography');
        fireEvent.click(
            screen.getByRole('button', {
                name: 'characters.draft.removeGoal',
            })
        );
        part('blocks.origin');
        answer('origin', 'X');
        create();

        expect((await sent()).goals ?? []).toEqual([]);
    });
});
