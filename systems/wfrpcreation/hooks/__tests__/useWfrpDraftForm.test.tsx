// @vitest-environment happy-dom

import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useWfrpDraftForm } from '../useWfrpDraftForm';

import '@/lib/test/install-systems';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { ApiError } from '@/lib/api/client';
import { CharacterType } from '@/lib/constants/characters';
import { mulberry32 } from '@/lib/utils/common/rng';
import { DEFAULT_ADVANCEMENT_RULES } from '@/systems/wfrpcareers/rules/advancement/rules';
import {
    createWfrpDraft,
    updateWfrpDraftIdentity,
} from '@/systems/wfrpcreation/api/draft';
import { WFRP_DRAFT_GOALS_MAX } from '@/systems/wfrpcreation/rules/limits';

const push = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push, refresh: () => {} }),
}));

vi.mock('@/systems/wfrpcreation/api/draft', () => ({
    createWfrpDraft: vi.fn().mockResolvedValue({}),
    updateWfrpDraftIdentity: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignMembers: () => ({ members: [] }),
    useCampaignRules: () => ({
        data: {
            system: { key: 'wfrp' },
            advancement: DEFAULT_ADVANCEMENT_RULES,
        },
    }),
}));

vi.mock('@/systems/wfrpcareers/hooks', () => ({
    useCareers: () => ({
        data: [
            { id: 'ca', name: 'A' },
            { id: 'cb', name: 'B' },
        ],
    }),
}));

vi.mock('@/lib/hooks/feats', () => ({
    useFeats: () => ({
        data: [
            { id: 'f0', name: 'F0' },
            { id: 'f1', name: 'F1' },
        ],
    }),
}));

const profile = {
    mods: { ws: 5 },
    move: 4,
    fate: 2,
    extraWounds: 0,
    talents: ['f0'],
    randomTalentCount: 2,
    randomTalents: [{ max: 100, featId: 'f1' }],
    careerTable: [
        { max: 50, careerId: 'ca' },
        { max: 100, careerId: 'cb' },
    ],
};

vi.mock('@/lib/hooks/races', () => ({
    useRaces: () => ({
        data: [
            { id: 'r1', name: 'Human' },
            { id: 'r2', name: 'Elf' },
            { id: 'r3', name: 'Dwarf' },
        ],
        isPending: false,
    }),
}));
vi.mock('@/systems/wfrpcreation/hooks/useRaceProfiles', () => ({
    useRaceProfiles: () => ({
        data: [
            { raceId: 'r1', profile },
            { raceId: 'r2', profile: { ...profile, careerTable: [] } },
            { raceId: 'r3', profile },
        ],
        isPending: false,
    }),
}));

const setup = (extra: Partial<Parameters<typeof useWfrpDraftForm>[0]> = {}) => {
    const wrapper = ({ children }: { children: ReactNode }) => (
        <ConfirmProvider>
            <QueryClientProvider client={new QueryClient()}>
                {children}
            </QueryClientProvider>
        </ConfirmProvider>
    );

    return renderHook(
        () =>
            useWfrpDraftForm({
                campaignId: 'c1',
                rng: mulberry32(7),
                ...extra,
            }),
        { wrapper }
    ).result;
};

type Form = ReturnType<typeof setup>;

const missing = (form: Form) =>
    form.current.quiz.missing.map((m) => m.questionId);

const goTo = (form: Form, id: string) => act(() => form.current.quiz.goTo(id));

/** Everything answered but the story */
const ready = (extra?: Parameters<typeof setup>[0]) => {
    const form = setup(extra);

    act(() => form.current.career.setMode('free'));
    act(() => form.current.career.pick('cb'));
    act(() => form.current.stats.setMode('free'));
    act(() => form.current.talents.roll());
    act(() => form.current.identity.set({ name: ' Hans ' }));

    return form;
};

const create = (form: Form) => act(async () => form.current.submit.onCreate());

const sent = () => vi.mocked(createWfrpDraft).mock.calls.at(-1)?.[1];

/** Sends the hero and waits until the server has refused it */
const refuse = async (form: Form) => {
    vi.mocked(createWfrpDraft).mockRejectedValueOnce(
        new ApiError('bad', 400, '/u', { issues: ['STATS_RANGE'] })
    );

    await create(form);
    await waitFor(() =>
        expect(form.current.submit.issueCodes).toEqual(['STATS_RANGE'])
    );
};

describe('useWfrpDraftForm', () => {
    beforeEach(() => {
        vi.stubGlobal('matchMedia', () => ({ matches: true }));
        push.mockReset();
        vi.mocked(createWfrpDraft)
            .mockReset()
            .mockResolvedValue({} as never);
        vi.mocked(updateWfrpDraftIdentity).mockClear();
    });

    it('lists only species with a usable profile and starts with the first one', () => {
        const form = setup();

        expect(form.current.species.data.map((s) => s.race.id)).toEqual([
            'r1',
            'r3',
        ]);
        expect(form.current.species.selected).toBe('r1');
        expect(missing(form)).not.toContain('species');
    });

    it('opens any step before the earlier ones are done', () => {
        const form = setup();

        goTo(form, 'talents');

        expect(form.current.quiz.step.id).toBe('talents');
        expect(missing(form)).toContain('career');
    });

    it('rolled career is the first roll, auto-picked, and cannot be rerolled', () => {
        const form = setup();

        act(() => form.current.career.roll());

        const rolls = form.current.career.rolls;

        expect(rolls).toHaveLength(2);
        expect(form.current.career.careerId).toBe(rolls[0].careerId);
        expect(missing(form)).not.toContain('career');

        act(() => form.current.career.pick('zzz'));
        expect(missing(form)).toContain('career');

        act(() => form.current.career.roll());
        expect(form.current.career.rolls).toEqual(rolls);
    });

    it('choice mode picks only among the two rolls and mode switches fix the pick', () => {
        const form = setup();

        act(() => form.current.career.roll());

        const rolls = form.current.career.rolls;

        act(() => form.current.career.setMode('choice'));
        expect(form.current.career.careerId).toBe(rolls[0].careerId);

        act(() => form.current.career.setMode('free'));
        act(() => form.current.career.pick('zzz'));
        act(() => form.current.career.setMode('choice'));
        expect(form.current.career.careerId).toBeUndefined();

        act(() => form.current.career.pick(rolls[1].careerId));
        expect(missing(form)).not.toContain('career');

        act(() => form.current.career.setMode('rolled'));
        expect(form.current.career.careerId).toBe(rolls[0].careerId);
    });

    it('stats and talents roll once and survive a mode change', () => {
        const form = setup();

        act(() => form.current.stats.roll());
        act(() => form.current.talents.roll());

        const { rolls } = form.current.stats;

        const { rolled } = form.current.talents;

        act(() => form.current.stats.roll());
        act(() => form.current.talents.roll());
        act(() => form.current.stats.setMode('free'));
        act(() => form.current.stats.setMode('rolled'));

        expect(form.current.stats.rolls).toEqual(rolls);
        expect(form.current.talents.rolled).toEqual(rolled);
    });

    it('a click on the species that is already picked keeps every roll', () => {
        const form = setup();

        act(() => form.current.career.roll());
        act(() => form.current.stats.roll());
        act(() => form.current.talents.roll());

        const { careerId, rolls } = form.current.career;

        const stats = form.current.stats.rolls;

        const { rolled } = form.current.talents;

        act(() => form.current.species.select('r1'));

        expect(form.current.career).toMatchObject({ careerId, rolls });
        expect(form.current.stats.rolls).toEqual(stats);
        expect(form.current.talents.rolled).toEqual(rolled);
    });

    it('another species drops the career, the rolls and the talents', () => {
        const form = setup();

        act(() => form.current.career.roll());
        act(() => form.current.stats.roll());
        act(() => form.current.talents.roll());
        act(() => form.current.species.select('r3'));

        expect(form.current.species).toMatchObject({
            selected: 'r3',
            hasRolls: false,
        });
        expect(form.current.career.careerId).toBeUndefined();
        expect(form.current.stats.rolls).toEqual([]);
        expect(form.current.talents.rolled).toEqual([]);
    });

    it.each<[string, (form: Form) => void]>([
        ['a career roll', (form) => form.current.career.roll()],
        ['a characteristics roll', (form) => form.current.stats.roll()],
        ['a talents roll', (form) => form.current.talents.roll()],
        ['a career picked by hand', (form) => form.current.career.pick('ca')],
    ])('%s is something a new species would destroy', (_name, run) => {
        const form = setup();

        expect(form.current.species.hasRolls).toBe(false);

        act(() => run(form));

        expect(form.current.species.hasRolls).toBe(true);
    });

    it('explains an unknown career only after one is picked', () => {
        const form = setup();

        expect(form.current.stepErrors('career')).toEqual([]);

        act(() => form.current.career.setMode('free'));
        act(() => form.current.career.pick('zzz'));

        expect(form.current.stepErrors('career')).toEqual(['CAREER_UNKNOWN']);
        expect(form.current.stepErrors('stats')).toEqual([]);
    });

    it('rolls stats deterministically and rearranging changes the experience bonus', () => {
        const first = setup();

        act(() => first.current.stats.roll());

        const rolls = first.current.stats.rolls;

        expect(rolls).toHaveLength(10);

        const second = setup();

        act(() => second.current.stats.roll());

        expect(second.current.stats.rolls).toEqual(rolls);

        act(() => second.current.career.setMode('choice'));
        act(() => second.current.career.pick('ca'));
        act(() => second.current.talents.roll());

        expect(second.current.preview).toMatchObject({
            ok: true,
            experience: 25 + 50,
        });

        act(() => second.current.stats.setMode('rearranged'));
        act(() => second.current.stats.swap(0, 1));

        expect(second.current.stats.arranged[0]).toBe(rolls[1]);
        expect(second.current.preview).toMatchObject({
            ok: true,
            experience: 25 + 25,
        });
    });

    it('free points with a wrong budget keep the characteristics open', () => {
        const form = setup();

        act(() => form.current.stats.setMode('free'));
        expect(missing(form)).not.toContain('stats');

        act(() => form.current.stats.setPoint(0, 12));
        expect(missing(form)).toContain('stats');
    });

    it('a hero for a player waits for the owner', () => {
        const form = ready({ dm: { characterType: CharacterType.PLAYER } });

        expect(missing(form)).toEqual(['player']);

        act(() => form.current.dm?.setOwnerId('u1'));

        expect(form.current.quiz.canCreate).toBe(true);
    });

    describe('Create', () => {
        it('sends the exact WfrpDraftInput and navigates', async () => {
            const form = ready();

            act(() => form.current.identity.set({ background: 'b' }));

            await create(form);

            expect(createWfrpDraft).toHaveBeenCalledWith('c1', {
                name: 'Hans',
                background: 'b',
                speciesId: 'r1',
                career: { mode: 'free', careerId: 'cb' },
                stats: { mode: 'free', points: Array(10).fill(10) },
                talents: form.current.talents.rolled,
            });
            expect(push).toHaveBeenCalledWith('/campaigns/c1/character');
        });

        it('with gaps it opens the first one and marks them', async () => {
            const form = ready();

            act(() => form.current.career.setMode('choice'));
            goTo(form, 'story');

            expect(form.current.revealed).toBe(false);

            await create(form);

            expect(createWfrpDraft).not.toHaveBeenCalled();
            expect(form.current.quiz.step.id).toBe('career');
            expect(form.current.revealed).toBe(true);
        });

        it('a double click sends one request, and so does a click after success', async () => {
            const form = ready();

            await act(async () => {
                form.current.submit.onCreate();
                form.current.submit.onCreate();
            });
            await create(form);

            expect(createWfrpDraft).toHaveBeenCalledOnce();
        });

        it('waits for the dice animation', async () => {
            const form = ready();

            vi.stubGlobal('matchMedia', () => ({ matches: false }));
            act(() => form.current.stats.roll());
            expect(form.current.reveal.rolling).toBe(true);

            await create(form);
            expect(createWfrpDraft).not.toHaveBeenCalled();

            act(() => form.current.reveal.skip());
            await create(form);
            expect(createWfrpDraft).toHaveBeenCalledOnce();
        });

        it('a rejected hero opens the step of the first issue and can be sent again', async () => {
            const form = ready();

            goTo(form, 'story');
            vi.mocked(createWfrpDraft).mockRejectedValueOnce(
                new ApiError('bad', 400, '/u', { issues: ['STATS_RANGE'] })
            );

            await create(form);

            expect(form.current.quiz.step.id).toBe('stats');
            await waitFor(() =>
                expect(form.current.submit.issueCodes).toEqual(['STATS_RANGE'])
            );
            expect(form.current.revealed).toBe(true);
            expect(push).not.toHaveBeenCalled();

            await create(form);

            expect(createWfrpDraft).toHaveBeenCalledTimes(2);
            expect(push).toHaveBeenCalledOnce();
        });

        it.each<[string, (form: Form) => void]>([
            ['another pick', (form) => form.current.stats.setPoint(0, 9)],
            ['another species', (form) => form.current.species.select('r3')],
            ['another player', (form) => form.current.dm?.setOwnerId('u2')],
            [
                'another name',
                (form) => form.current.identity.set({ name: 'Greta' }),
            ],
            [
                'another photo',
                (form) =>
                    form.current.identity.set({ avatar: 'https://a.b/c.png' }),
            ],
        ])('%s takes the refusal away', async (_name, change) => {
            const form = ready({ dm: { characterType: CharacterType.PLAYER } });

            act(() => form.current.dm?.setOwnerId('u1'));
            await refuse(form);

            act(() => change(form));

            expect(form.current.submit.error).toBeNull();
            expect(form.current.submit.issueCodes).toEqual([]);
        });

        it('the story that turns into a biography keeps the refusal', async () => {
            const form = ready();

            await refuse(form);
            act(() => form.current.story.set('origin', 'Town'));
            act(() => form.current.story.leave());

            expect(form.current.identity.values.background).toBeDefined();
            expect(form.current.submit.error).toBeInstanceOf(ApiError);
            expect(form.current.submit.issueCodes).toEqual(['STATS_RANGE']);
        });

        it('stays pending after success, until the page leaves', async () => {
            const form = ready();

            await create(form);
            await waitFor(() => expect(push).toHaveBeenCalledOnce());

            expect(form.current.submit.isPending).toBe(true);
        });

        it('an error without issues leaves the user where they are', async () => {
            const form = ready();

            goTo(form, 'talents');
            vi.mocked(createWfrpDraft).mockRejectedValueOnce(new Error('off'));

            await create(form);

            expect(form.current.quiz.step.id).toBe('talents');
            await waitFor(() =>
                expect(form.current.submit.error).toBeInstanceOf(Error)
            );
        });
    });

    describe('editing a saved draft', () => {
        const edit = (identity: { name: string } & Record<string, unknown>) =>
            setup({ characterId: 'ch1', initialIdentity: identity });

        it('has one step and patches the identity', async () => {
            const form = edit({ name: 'Old' });

            expect(form.current.quiz.steps.map((s) => s.id)).toEqual([
                'identity',
            ]);
            expect(form.current.species.selected).toBeUndefined();

            act(() => form.current.identity.set({ name: 'New' }));

            await create(form);

            expect(updateWfrpDraftIdentity).toHaveBeenCalledWith('c1', 'ch1', {
                name: 'New',
            });
            expect(createWfrpDraft).not.toHaveBeenCalled();
            expect(push).toHaveBeenCalledWith('/campaigns/c1/character');
        });

        it('keeps the saved biography and drops a legacy alignment', async () => {
            const goals = [{ text: 'Get rich', kind: 'main' }];

            const form = edit({
                name: 'Old',
                alignment: 'lawful good',
                background: 'Bio',
                goals,
            });

            await create(form);

            expect(updateWfrpDraftIdentity).toHaveBeenCalledWith('c1', 'ch1', {
                name: 'Old',
                background: 'Bio',
                goals,
            });
        });

        it('does not save a hero without a name', async () => {
            const form = edit({ name: 'Old' });

            act(() => form.current.identity.set({ name: ' ' }));

            await create(form);

            expect(updateWfrpDraftIdentity).not.toHaveBeenCalled();
            expect(form.current.revealed).toBe(true);
        });
    });

    describe('story answers in the biography', () => {
        const answer = (
            form: Form,
            ...[id, text]: Parameters<Form['current']['story']['set']>
        ) => act(() => form.current.story.set(id, text));

        const leave = (form: Form) => act(() => form.current.story.leave());

        const goals = (form: Form) =>
            form.current.identity.values.goals?.map((g) => g.text);

        it('leaving an unanswered story changes nothing', () => {
            const form = ready();

            leave(form);

            expect(form.current.identity.values).toEqual({ name: ' Hans ' });
        });

        it('leaving the questions fills an untouched biography', () => {
            const form = ready();

            answer(form, 'origin', 'Town');
            leave(form);

            expect(form.current.identity.values.background).toContain(
                'heroStory.sentences.origin'
            );
            expect(form.current.identity.quiz.canReplace).toBe(false);
        });

        it('Create straight from the questions carries the biography', async () => {
            const form = ready();

            answer(form, 'origin', 'Town');
            answer(form, 'ambitionLong', 'Get rich');

            await create(form);

            expect(sent()?.background).toContain('heroStory.sentences.origin');
            expect(sent()?.goals).toEqual([{ text: 'Get rich', kind: 'main' }]);
        });

        it('a quiz goal the user removed is not sent', async () => {
            const form = ready();

            answer(form, 'ambitionLong', 'Get rich');
            leave(form);
            expect(goals(form)).toEqual(['Get rich']);

            act(() => form.current.identity.set({ goals: [] }));

            await create(form);

            expect(sent()).toBeDefined();
            expect(sent()?.goals).toBeUndefined();
        });

        it('a removed quiz goal stays away after another answer', async () => {
            const form = ready();

            answer(form, 'ambitionLong', 'Get rich');
            leave(form);
            act(() => form.current.identity.set({ goals: [] }));
            answer(form, 'origin', 'Town');

            await create(form);

            expect(sent()?.background).toContain('heroStory.sentences.origin');
            expect(sent()?.goals).toBeUndefined();
        });

        it('keeps a manual background and offers a replace button', () => {
            const form = ready();

            answer(form, 'origin', 'Town');
            leave(form);
            act(() => form.current.identity.set({ background: 'mine' }));
            answer(form, 'origin', 'Village');
            leave(form);

            expect(form.current.identity.values.background).toBe('mine');
            expect(form.current.identity.quiz.canReplace).toBe(true);

            act(() => form.current.identity.quiz.replace());

            expect(form.current.identity.values.background).toContain(
                'Village'
            );
            expect(form.current.identity.quiz.canReplace).toBe(false);
        });

        it('a new answer replaces its old goal and keeps hand-typed ones', () => {
            const form = ready();

            answer(form, 'ambitionLong', 'First');
            leave(form);
            act(() =>
                form.current.identity.set({
                    goals: [
                        ...(form.current.identity.values.goals ?? []),
                        { text: 'Typed', kind: 'personal' },
                    ],
                })
            );
            answer(form, 'ambitionLong', 'Second');
            leave(form);

            expect(goals(form)).toEqual(['Typed', 'Second']);
        });

        it('never exceeds the server goal limit when quiz goals meet typed ones', () => {
            const form = ready();

            answer(form, 'ambitionLong', 'A');
            answer(form, 'ambitionShort', 'B');
            answer(form, 'secret', 'C');
            act(() =>
                form.current.identity.set({
                    goals: ['T1', 'T2', 'T3'].map((text) => ({
                        text,
                        kind: 'personal',
                    })),
                })
            );
            leave(form);

            expect(goals(form)).toHaveLength(WFRP_DRAFT_GOALS_MAX);
            expect(goals(form)?.slice(0, 3)).toEqual(['T1', 'T2', 'T3']);
        });

        it('warns about a too long story and submits a background within 4000', async () => {
            const form = ready();

            answer(form, 'origin', 'word '.repeat(1000));

            expect(form.current.identity.quiz.truncated).toBe(true);

            await create(form);

            expect(sent()?.background?.length).toBeGreaterThan(3000);
            expect(sent()?.background?.length).toBeLessThanOrEqual(4000);
        });

        it('answers or a biography mark the story as told', () => {
            const form = ready();

            const told = () => form.current.quiz.progress.story.filled;

            expect(told()).toBe(0);

            answer(form, 'origin', 'Town');
            expect(told()).toBe(1);

            answer(form, 'origin', '');
            expect(told()).toBe(0);

            act(() => form.current.identity.set({ background: 'Bio' }));
            expect(told()).toBe(1);
        });
    });
});
