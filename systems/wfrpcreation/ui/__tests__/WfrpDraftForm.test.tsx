// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    cleanup,
    fireEvent,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WfrpDraftForm } from '../WfrpDraftForm';

import '@/lib/test/install-systems';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { ApiError } from '@/lib/api/client';
import { DEFAULT_ADVANCEMENT_RULES } from '@/systems/wfrpcareers/rules/advancement/rules';
import {
    createWfrpDraft,
    updateWfrpDraftIdentity,
} from '@/systems/wfrpcreation/api/draft';

const push = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push, refresh: () => {} }),
}));

vi.mock('@/systems/wfrpcreation/api/draft', () => ({
    createWfrpDraft: vi.fn(),
    updateWfrpDraftIdentity: vi.fn(),
}));

vi.mock('@/components/ui/select-field', async () => ({
    SelectField: (await import('@/components/ui/__tests__/select-field-mock'))
        .SelectField,
}));

type Query = 'races' | 'profiles' | 'rules' | 'careers' | 'feats';

const data = vi.hoisted(() => ({
    races: [] as unknown[],
    profiles: [] as unknown[],
    /** what a query looks like while it is not simply loaded */
    state: {} as Partial<Record<Query, object>>,
    edition: undefined as { preset: string } | undefined,
}));

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignMembers: () => ({
        members: [
            {
                id: 'p1',
                displayName: 'Anna',
                email: 'a@x.io',
                role: 'player',
            },
        ],
    }),
    useCampaignRules: () => ({
        data: {
            system: { key: 'wfrp' },
            advancement: DEFAULT_ADVANCEMENT_RULES,
            edition: data.edition,
        },
        ...data.state.rules,
    }),
}));

vi.mock('@/systems/wfrpcareers/hooks', () => {
    const tier = {
        name: 'T',
        characteristics: ['ws', 'int', 'wp'],
        skills: ['athletics', 'stealth', 'ride'],
        talents: ['f0', 'f1'],
        trappings: ['Rope'],
    };

    const careers = [
        { id: 'ca', name: 'Soldier', tiers: [tier, tier, tier, tier] },
        { id: 'cb', name: 'Scribe', tiers: [tier, tier, tier, tier] },
    ];

    return { useCareers: () => ({ data: careers, ...data.state.careers }) };
});

vi.mock('@/lib/hooks/feats', () => {
    const feats = ['Hardy', 'Lucky', 'Sharp', 'Quiet'].map((name, i) => ({
        id: `f${i}`,
        name,
    }));

    return { useFeats: () => ({ data: feats, ...data.state.feats }) };
});

vi.mock('@/lib/hooks/races', () => ({
    useRaces: () => ({ data: data.races, ...data.state.races }),
}));

vi.mock('@/systems/wfrpcreation/hooks/useRaceProfiles', () => ({
    useRaceProfiles: () => ({ data: data.profiles, ...data.state.profiles }),
}));

const profile = {
    mods: { ws: 5 },
    move: 4,
    fate: 2,
    extraWounds: 0,
    talents: ['f0'],
    randomTalentCount: 1,
    randomTalents: [{ max: 100, featId: 'f1' }],
    careerTable: [
        { max: 50, careerId: 'ca' },
        { max: 100, careerId: 'cb' },
    ],
};

const canonProfile = {
    ...profile,
    skillPicks: { count: 2, options: ['athletics', 'cool', 'dodge'] },
    talentChoices: [['f2', 'f3']],
};

type Props = Partial<Parameters<typeof WfrpDraftForm>[0]>;

const mount = (props: Props = {}) =>
    renderWithConfirm(
        <QueryClientProvider client={new QueryClient()}>
            <WfrpDraftForm campaignId="c1" {...props} />
        </QueryClientProvider>
    );

const button = (name: string | RegExp) => screen.getByRole('button', { name });

const click = (name: string | RegExp) => fireEvent.click(button(name));

const stepper = () =>
    screen.queryByRole('navigation', { name: 'characterQuiz.stepper.label' });

const step = (id: string) =>
    fireEvent.click(
        within(stepper() as HTMLElement).getByRole('button', {
            name: new RegExp(`wizard\\.steps\\.${id}`),
        })
    );

const currentStep = () =>
    stepper()?.querySelector('[aria-current="step"]')?.textContent;

const nameField = () =>
    screen.getByRole('textbox', { name: 'wfrpCreation.identity.name' });

const typeName = (value = 'Hans') =>
    fireEvent.change(nameField(), { target: { value } });

const create = () => button('wfrpCreation.wizard.submit');

const alerts = () => screen.queryAllByRole('alert').map((a) => a.textContent);

/** Answers everything the old edition asks for, the talents are rolled last */
const fill = () => {
    typeName();
    step('career');
    click('wfrpCreation.career.roll');
    step('stats');
    click('wfrpCreation.stats.roll');
    step('talents');
    click('wfrpCreation.talents.roll');
};

const heroes = vi.mocked(createWfrpDraft);

beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    data.races = [{ id: 'r1', name: 'Human' }];
    data.profiles = [{ raceId: 'r1', profile }];
    data.state = {};
    data.edition = undefined;
    heroes.mockReset().mockResolvedValue({} as never);
    vi.mocked(updateWfrpDraftIdentity)
        .mockReset()
        .mockResolvedValue({} as never);
});

afterEach(cleanup);

describe('WfrpDraftForm', () => {
    const QUERIES: Query[] = ['races', 'profiles', 'rules', 'careers', 'feats'];

    const PENDING = { data: undefined, isPending: true };

    const failedLoad = () => ({
        data: undefined,
        isError: true,
        isLoadingError: true,
        error: new ApiError('server is down', 500, '/x'),
        refetch: vi.fn(),
    });

    it.each(QUERIES)('waits for the %s', (query) => {
        data.state = { [query]: PENDING };
        mount();

        expect(
            screen.getByText('wfrpCreation.species.loading')
        ).toBeInTheDocument();
        expect(stepper()).toBeNull();
    });

    it.each(QUERIES)('says that the %s failed and asks again', (query) => {
        const failed = failedLoad();

        data.state = { [query]: failed };
        mount();

        expect(alerts()).toEqual([expect.stringContaining('server is down')]);
        expect(stepper()).toBeNull();

        click('common.states.retry');

        expect(failed.refetch).toHaveBeenCalledOnce();
    });

    it('a failed refresh leaves the loaded form open', () => {
        data.state = {
            careers: { isError: true, error: new Error('server is down') },
        };
        mount();

        expect(stepper()).toBeInTheDocument();
        expect(alerts()).toEqual([]);
    });

    it('without a ready species only explains it and lets the player leave', () => {
        data.profiles = [];
        mount();

        expect(
            screen.getByText('wfrpCreation.species.notReadyTitle')
        ).toBeInTheDocument();
        expect(stepper()).toBeNull();
        expect(
            screen.queryByRole('button', { name: 'wfrpCreation.wizard.submit' })
        ).toBeNull();
        expect(
            screen.getByRole('link', { name: 'common.actions.cancel' })
        ).toHaveAttribute('href', '/campaigns/c1/character');
    });

    it('the stepper opens any step and marks the finished ones', () => {
        mount();
        step('story');

        expect(
            screen.getByRole('textbox', { name: 'heroStory.questions.origin' })
        ).toBeInTheDocument();
        expect(currentStep()).toContain('steps.story');

        step('stats');
        click('wfrpCreation.stats.roll');

        const done = within(stepper() as HTMLElement)
            .getAllByRole('button')
            .filter((b) => within(b).queryByTestId('quiz-step-done'));

        expect(done.map((b) => b.textContent)).toEqual([
            expect.stringContaining('steps.stats'),
        ]);
    });

    it('a blocked Create leads to the first gap and names the gaps', () => {
        mount();
        step('stats');

        expect(alerts()).toEqual([]);
        expect(create()).toHaveAttribute('aria-disabled', 'true');

        fireEvent.click(create());

        expect(currentStep()).toContain('steps.species');
        expect(nameField()).toHaveAttribute('aria-invalid', 'true');
        expect(alerts()).toEqual([
            ['name', 'career', 'stats', 'randomTalents']
                .map((id) => `wfrpCreation.missing.${id}`)
                .join(' · '),
        ]);
        expect(heroes).not.toHaveBeenCalled();
    });

    it('creates the hero from any step and shows the starting experience', async () => {
        mount();
        fill();

        expect(create()).not.toHaveAttribute('aria-disabled');
        expect(
            screen.queryByText(/wfrpCreation\.identity\.experience/)
        ).toBeNull();

        step('story');

        expect(
            screen.getByText(/wfrpCreation\.identity\.experience/)
        ).toBeInTheDocument();

        step('career');
        fireEvent.click(create());

        await waitFor(() => expect(heroes).toHaveBeenCalledTimes(1));

        const [campaign, body] = heroes.mock.calls[0];

        expect(campaign).toBe('c1');
        expect(body).toMatchObject({
            name: 'Hans',
            speciesId: 'r1',
            career: { mode: 'rolled' },
            stats: { mode: 'rolled' },
            talents: ['f1'],
        });
        expect(body).not.toHaveProperty('owner');
    });

    it('says nothing about experience when the choices bring none', () => {
        const free = (part: string) =>
            fireEvent.click(
                screen.getByRole('radio', {
                    name: new RegExp(`wfrpCreation\\.${part}\\.modes\\.free`),
                })
            );

        mount();
        typeName();
        step('career');
        free('career');
        fireEvent.click(screen.getByRole('radio', { name: /Scribe/ }));
        step('stats');
        free('stats');
        step('talents');
        click('wfrpCreation.talents.roll');
        step('story');

        expect(create()).not.toHaveAttribute('aria-disabled');
        expect(
            screen.queryByText(/wfrpCreation\.identity\.experience/)
        ).toBeNull();
    });

    it('Create right from the story keeps the answer that is still open', async () => {
        mount();
        fill();
        step('story');
        fireEvent.change(
            screen.getByRole('textbox', { name: 'heroStory.questions.origin' }),
            { target: { value: 'the river port' } }
        );
        fireEvent.click(create());

        await waitFor(() => expect(heroes).toHaveBeenCalledTimes(1));
        expect(heroes.mock.calls[0][1].background).toContain('the river port');
    });

    it('two quick clicks create one hero', async () => {
        mount();
        fill();

        const submit = create();

        fireEvent.click(submit);
        fireEvent.click(submit);

        await waitFor(() => expect(heroes).toHaveBeenCalled());
        expect(heroes).toHaveBeenCalledTimes(1);
    });

    it('Create waits for the dice; Escape stops them', async () => {
        vi.stubGlobal('matchMedia', () => ({ matches: false }));
        mount();
        typeName();

        const settle = () => fireEvent.keyDown(window, { key: 'Escape' });

        step('career');
        click('wfrpCreation.career.roll');
        settle();
        step('stats');
        click('wfrpCreation.stats.roll');
        settle();
        step('talents');
        click('wfrpCreation.talents.roll');

        expect(screen.getByTestId('quiz-busy-overlay')).toBeInTheDocument();

        fireEvent.click(create());
        settle();

        expect(screen.queryByTestId('quiz-busy-overlay')).toBeNull();
        expect(heroes).not.toHaveBeenCalled();

        fireEvent.click(create());

        await waitFor(() => expect(heroes).toHaveBeenCalledTimes(1));
    });

    it('buttons inside a step never press Create', () => {
        mount();
        step('career');
        fireEvent.click(
            screen.getByRole('radio', {
                name: /wfrpCreation\.career\.modes\.free/,
            })
        );
        fireEvent.change(screen.getByRole('searchbox'), {
            target: { value: 'nobody' },
        });
        // the empty list has its own button besides the cross in the field
        fireEvent.click(screen.getByText('common.search.clear'));

        expect(currentStep()).toContain('steps.career');
        expect(alerts()).toEqual([]);
        expect(screen.getByRole('searchbox')).toHaveValue('');
    });

    it('shows a message per server code and falls back to the general text', async () => {
        mount();
        fill();
        heroes.mockRejectedValueOnce(
            new ApiError('invalid', 400, '/x', {
                issues: ['CAREER_NOT_IN_TABLE', 'TALENT_COUNT'],
            })
        );
        fireEvent.click(create());

        expect(
            await screen.findByText(
                'wfrpCreation.errors.CAREER_NOT_IN_TABLE · wfrpCreation.errors.TALENT_COUNT'
            )
        ).toBeInTheDocument();
        expect(currentStep()).toContain('steps.career');

        heroes.mockRejectedValueOnce(new ApiError('plain failure', 500, '/x'));
        fireEvent.click(create());

        expect(await screen.findByText('plain failure')).toBeInTheDocument();
    });

    it('an existing draft is one screen with the name, the biography and the goals', async () => {
        mount({
            characterId: 'ch1',
            initialIdentity: { name: 'Hans', background: 'Born at sea' },
        });

        expect(stepper()).toBeNull();
        expect(
            screen.getByText('wfrpCreation.identity.reopenNote')
        ).toBeInTheDocument();
        expect(screen.queryByText(/heroStory\.questions/)).toBeNull();
        expect(
            screen.queryByRole('button', { name: 'characterQuiz.continue' })
        ).toBeNull();
        expect(
            screen.getByRole('textbox', {
                name: 'wfrpCreation.identity.background',
            })
        ).toHaveValue('Born at sea');
        expect(
            screen.getByRole('textbox', {
                name: 'wfrpCreation.identity.goalPlaceholder',
            })
        ).toBeInTheDocument();

        typeName('Grete');
        click('wfrpCreation.wizard.submitEdit');

        await waitFor(() =>
            expect(updateWfrpDraftIdentity).toHaveBeenCalledExactlyOnceWith(
                'c1',
                'ch1',
                { name: 'Grete', background: 'Born at sea' }
            )
        );
    });

    it.each([
        ['is still loading', PENDING],
        ['has failed', failedLoad()],
    ])('an existing draft opens while the catalogue %s', (_name, state) => {
        data.state = Object.fromEntries(QUERIES.map((q) => [q, state]));
        mount({ characterId: 'ch1', initialIdentity: { name: 'Hans' } });

        expect(nameField()).toHaveValue('Hans');
    });

    it('an existing draft cannot lose its name', () => {
        mount({ characterId: 'ch1', initialIdentity: { name: 'Hans' } });
        typeName(' ');
        click('wfrpCreation.wizard.submitEdit');

        expect(nameField()).toHaveAttribute('aria-invalid', 'true');
        expect(alerts()).toEqual(['wfrpCreation.missing.name']);
        expect(updateWfrpDraftIdentity).not.toHaveBeenCalled();
    });

    describe('for the GM', () => {
        it('a player hero needs a player; Cancel returns to the GM list', async () => {
            mount({ dm: { characterType: 'player' } });

            expect(
                screen.getByRole('link', { name: 'common.actions.cancel' })
            ).toHaveAttribute('href', '/campaigns/c1/dm/characters');

            fill();
            fireEvent.click(create());

            expect(heroes).not.toHaveBeenCalled();
            expect(alerts()).toEqual(['wfrpCreation.missing.player']);

            fireEvent.change(
                screen.getByRole('combobox', {
                    name: 'wfrpCreation.identity.player',
                }),
                { target: { value: 'p1' } }
            );
            fireEvent.click(create());

            await waitFor(() =>
                expect(heroes).toHaveBeenCalledWith(
                    'c1',
                    expect.objectContaining({
                        owner: { type: 'player', controlledBy: 'p1' },
                    })
                )
            );
        });

        describe('leaving by the cancel link', () => {
            // the DOM would follow the link and the next test would start on that page
            const stay = (e: Event) => {
                if ((e.target as Element).closest('a')) e.preventDefault();
            };

            beforeEach(() => {
                push.mockReset();
                window.addEventListener('click', stay);
            });

            afterEach(() => window.removeEventListener('click', stay));

            const leave = () =>
                fireEvent.click(
                    screen.getByRole('link', { name: 'common.actions.cancel' })
                );

            const question = () =>
                screen.queryByText('common.confirm.unsavedTitle');

            it('asks nothing while only the default species is picked', () => {
                mount({ dm: { characterType: 'npc_hero' } });
                leave();

                expect(question()).toBeNull();
            });

            it('asks once something is typed', async () => {
                mount({ dm: { characterType: 'npc_hero' } });
                typeName('Hans');
                leave();

                fireEvent.click(
                    await screen.findByText('common.confirm.leave')
                );
                await waitFor(() =>
                    expect(push).toHaveBeenCalledWith(
                        '/campaigns/c1/dm/characters'
                    )
                );
            });

            it('asks nothing after the hero is created', async () => {
                mount({ dm: { characterType: 'npc_hero' } });
                fill();
                fireEvent.click(create());
                await waitFor(() => expect(push).toHaveBeenCalled());

                step('species');
                leave();
                expect(question()).toBeNull();
            });
        });

        it('an NPC needs no player', async () => {
            mount({ dm: { characterType: 'npc_hero' } });

            expect(screen.queryByRole('combobox')).toBeNull();

            fill();
            fireEvent.click(create());

            await waitFor(() =>
                expect(heroes).toHaveBeenCalledWith(
                    'c1',
                    expect.objectContaining({
                        owner: expect.objectContaining({ type: 'npc_hero' }),
                    })
                )
            );
        });
    });

    describe('canon edition, a player on their own', () => {
        beforeEach(() => {
            data.edition = { preset: 'canon5e' };
            data.profiles = [{ raceId: 'r1', profile: canonProfile }];
        });

        const pick = (name: string) =>
            fireEvent.click(
                screen.getByRole('checkbox', {
                    name: `gameTerms.wfrpSkills.${name}`,
                })
            );

        const advance = (name: string, times: number) => {
            for (let i = 0; i < times; i++)
                click(`wfrpCreation.canon.inc: gameTerms.wfrpSkills.${name}`);
        };

        const spendBonus = () => {
            step('stats');

            for (let i = 0; i < 6; i++)
                click(
                    'wfrpCreation.canon.inc: gameTerms.characteristics.ws.label'
                );
        };

        it('picks species skills, career skills and every talent', async () => {
            mount();
            fill();
            step('skills');
            pick('cool');
            pick('dodge');
            advance('athletics', 3);
            advance('stealth', 3);
            advance('ride', 2);
            step('talents');
            fireEvent.click(screen.getByRole('radio', { name: 'Quiet' }));
            fireEvent.click(
                within(
                    screen.getByRole('radiogroup', {
                        name: 'wfrpCreation.talents.career',
                    })
                ).getByRole('radio', { name: /^Lucky/ })
            );
            fireEvent.click(create());

            expect(heroes).not.toHaveBeenCalled();
            expect(currentStep()).toContain('steps.stats');
            expect(alerts()).toEqual(['wfrpCreation.missing.careerBonus']);

            spendBonus();
            fireEvent.click(create());

            await waitFor(() => expect(heroes).toHaveBeenCalledTimes(1));

            const body = heroes.mock.calls[0][1];

            expect(body.canon).toMatchObject({
                speciesSkills: ['cool', 'dodge'],
                careerSkills: { athletics: 3, stealth: 3, ride: 2 },
                speciesTalents: ['f3'],
                careerTalent: 'f1',
                distribution: { ws: 6 },
            });
            expect(body.talents).toEqual(['f1']);
            expect(body).not.toHaveProperty('owner');
        });

        it('says at once that a species pick has put a skill over its limit', () => {
            mount();
            fill();
            step('skills');
            advance('athletics', 3);

            expect(alerts()).toEqual([]);

            pick('athletics');

            expect(alerts()).toEqual(['wfrpCreation.errors.SKILL_CAP']);
        });
    });
});
