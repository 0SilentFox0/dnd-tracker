// @vitest-environment happy-dom
import {
    cleanup,
    fireEvent,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CharacterQuizForm } from '@/components/characters/quiz/CharacterQuizForm';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';

const state = vi.hoisted(() => ({
    races: [] as { id: string; name: string; icon: null }[],
    classes: [] as Record<string, unknown>[],
    classesEnabled: null as boolean | null,
    archetypes: [] as { value: string; label: string }[],
    lineage: true,
    columns: new Set<string>(['classes']),
    hasUi: true,
    mutate: vi.fn(),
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

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock('@/components/character-profile/sheet/PortraitDialog', () => ({
    PortraitDialog: () => null,
}));

vi.mock('@/components/characters/basic/CharacterBasicInfo', () => ({
    CharacterBasicInfo: ({
        basicInfo,
        classMode,
    }: {
        basicInfo: {
            set: (k: string, v: unknown) => void;
            data: { classes?: { classId: string }[] };
        };
        classMode?: unknown;
    }) =>
        classMode ? (
            <button
                type="button"
                onClick={() =>
                    basicInfo.set('classes', [
                        {
                            ...basicInfo.data.classes?.[0],
                            level: 3,
                            subclass: 'Champion',
                        },
                    ])
                }
            >
                set-level-3
            </button>
        ) : (
            <div>basic-info</div>
        ),
}));

vi.mock('@/components/characters/skills/CharacterSkillsSection', () => ({
    CharacterSkillsSection: () => null,
}));

vi.mock('@/components/characters/abilities/CharacterAbilitiesSection', () => ({
    CharacterAbilitiesSection: () => null,
}));

vi.mock('@/components/characters/stats/SystemFormFields', () => ({
    SystemFormFields: () => null,
}));

vi.mock('@/components/choices/character/CharacterChoicesTab', () => ({
    CharacterChoicesTab: () => null,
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
    useCampaignMembers: () => ({ members: [], isLoading: false }),
}));

vi.mock('@/lib/hooks/races', () => ({
    useRaces: () => ({ data: state.races }),
}));

vi.mock('@/lib/hooks/classes', () => ({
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
    useCreateCharacter: () => ({ mutateAsync: state.mutate }),
    useChoiceRefs: () => ({ ready: false }),
    useOpenSpellPicks: () => 0,
    useSkillLedger: () => ({ view: null }),
}));

beforeEach(() => {
    localStorage.clear();
    state.races = [{ id: 'r1', name: 'Elf', icon: null }];
    state.classes = [
        klass('fighter', 'Fighter', ['str', 'con']),
        klass('wizard', 'Wizard', ['int', 'wis'], 'int'),
    ];
    state.lineage = true;
    state.columns = new Set(['classes']);
    state.hasUi = true;
    state.classesEnabled = null;
    state.archetypes = [];
    state.mutate = vi.fn().mockResolvedValue({});
});

afterEach(cleanup);

const renderForm = () =>
    renderWithConfirm(
        <CharacterQuizForm
            campaignId="c1"
            characterType="npc_hero"
            systemKey="d20"
        />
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

const back = () =>
    fireEvent.click(screen.getByRole('button', { name: 'characterQuiz.back' }));

const create = () =>
    fireEvent.click(screen.getByRole('button', { name: 'characterQuiz.create' }));

const scores = () =>
    screen.getAllByTestId('quiz-score').map((n) => n.textContent ?? '');

describe('CharacterQuizForm', () => {
    it('creates a hero once name, race and class are filled', async () => {
        renderForm();
        typeName();
        pick(/Elf/);
        next();
        pick(/Fighter/);
        create();

        await waitFor(() => expect(state.mutate).toHaveBeenCalledTimes(1));
        expect(state.mutate.mock.calls[0][0].basicInfo.name).toBe('Aria');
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
        next();
        pick(/Fighter/);
        create();
        expect(state.mutate).not.toHaveBeenCalled();
    });

    it('recommends scores on class pick and keeps a manual score afterwards', () => {
        renderForm();
        fireEvent.click(screen.getByRole('radio', { name: 'characterQuiz.mode.advanced' }));

        const before = scores();

        next();
        pick(/Fighter/);
        expect(scores()).not.toEqual(before);

        fireEvent.click(
            screen.getByRole('button', { name: /characterQuiz\.step\.combat/ })
        );
        fireEvent.click(screen.getByRole('button', { name: 'set-str' }));
        fireEvent.click(
            screen.getByRole('button', { name: /characterQuiz\.step\.basics/ })
        );
        next();
        pick(/Wizard/);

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
        next();

        expect(screen.getByText('characterQuiz.missing.class')).toBeTruthy();

        create();
        expect(state.mutate).not.toHaveBeenCalled();
        expect(screen.getByRole('alert').textContent).toContain(
            'characterQuiz.missing.class'
        );
    });

    it('keeps the level and subclass set in Details in class mode', async () => {
        renderForm();
        fireEvent.click(
            screen.getByRole('radio', { name: 'characterQuiz.mode.advanced' })
        );
        typeName();
        pick(/Elf/);
        next();
        pick(/Fighter/);
        next();
        fireEvent.click(screen.getByRole('button', { name: 'set-level-3' }));
        create();

        await waitFor(() => expect(state.mutate).toHaveBeenCalledTimes(1));

        const [entry] = state.mutate.mock.calls[0][0].basicInfo.classes;

        expect(entry).toMatchObject({
            classId: 'fighter',
            level: 3,
            subclass: 'Champion',
        });
    });

    it('lets quick mode set the core scores', () => {
        renderForm();
        fireEvent.click(
            screen.getByRole('button', { name: /characterQuiz\.step\.combat/ })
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
        next();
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

        next();
        next();
        expect(screen.queryByText('characterQuiz.q.details.title')).toBeNull();
        back();
        back();

        fireEvent.click(
            screen.getByRole('radio', { name: 'characterQuiz.mode.advanced' })
        );
        next();
        next();
        expect(screen.getByText('characterQuiz.q.details.title')).toBeTruthy();

        toQuick();
        expect(screen.queryByText('characterQuiz.q.details.title')).toBeNull();
        expect(nameValue()).toBe('Bran');
    });

    it.each(['quick', 'advanced'] as const)(
        'renders at most 3 questions on every %s screen and walks them with Continue',
        (mode) => {
            state.classes = [klass('fighter', 'Fighter', ['str'])];
            renderForm();

            if (mode === 'advanced')
                fireEvent.click(
                    screen.getByRole('radio', {
                        name: 'characterQuiz.mode.advanced',
                    })
                );

            let screens = 0;

            while (screens < 20) {
                screens += 1;
                expect(
                    document.querySelectorAll('.quiz-q').length
                ).toBeGreaterThan(0);
                expect(
                    document.querySelectorAll('.quiz-q').length
                ).toBeLessThanOrEqual(3);

                if (!screen.queryByRole('button', { name: 'characterQuiz.continue' }))
                    break;

                next();
            }

            expect(screens).toBeLessThan(20);
            expect(screens).toBeGreaterThan(mode === 'quick' ? 2 : 4);
        }
    );
});
