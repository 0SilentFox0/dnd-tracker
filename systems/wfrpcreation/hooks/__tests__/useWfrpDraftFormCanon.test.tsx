// @vitest-environment happy-dom

import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useWfrpDraftForm } from '../useWfrpDraftForm';

import '@/lib/test/install-systems';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { mulberry32 } from '@/lib/utils/common/rng';
import { DEFAULT_ADVANCEMENT_RULES } from '@/systems/wfrpcareers/rules/advancement/rules';
import { createWfrpDraft } from '@/systems/wfrpcreation/api/draft';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock('@/systems/wfrpcreation/api/draft', () => ({
    createWfrpDraft: vi.fn().mockResolvedValue({}),
    updateWfrpDraftIdentity: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignMembers: () => ({ members: [] }),
    useCampaignRules: () => ({
        data: {
            system: { key: 'wfrp' },
            edition: { preset: 'canon5e' },
            advancement: DEFAULT_ADVANCEMENT_RULES,
        },
    }),
}));

const tier = {
    name: 'T',
    characteristics: ['ws', 'int', 'wp'],
    skills: ['x', 'y', 'z'],
    talents: ['f0', 'f1'],
    trappings: ['Rope'],
};

vi.mock('@/systems/wfrpcareers/hooks', () => ({
    useCareers: () => ({
        data: [{ id: 'ca', name: 'A', tiers: [tier, tier, tier, tier] }],
    }),
}));

vi.mock('@/lib/hooks/feats', () => ({
    useFeats: () => ({
        data: [
            { id: 'f0', name: 'F0', maxRank: 1 },
            { id: 'f1', name: 'F1', maxRank: 2 },
            { id: 'f2', name: 'F2', maxRank: null },
            { id: 'f3', name: 'F3', maxRank: null },
        ],
    }),
}));

const profile = {
    mods: {},
    move: 4,
    fate: 2,
    extraWounds: 0,
    talents: ['f0', 'f1'],
    talentChoices: [['f2', 'f3']],
    randomTalentCount: 1,
    randomTalents: [{ max: 100, featId: 'f1' }],
    careerTable: [{ max: 100, careerId: 'ca' }],
    skillPicks: { count: 2, options: ['a', 'b', 'c'] },
};

vi.mock('@/lib/hooks/races', () => ({
    useRaces: () => ({ data: [{ id: 'r1', name: 'Human' }], isPending: false }),
}));

vi.mock('@/systems/wfrpcreation/hooks/useRaceProfiles', () => ({
    useRaceProfiles: () => ({
        data: [{ raceId: 'r1', profile }],
        isPending: false,
    }),
}));

const setup = () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
        <ConfirmProvider>
            <QueryClientProvider client={new QueryClient()}>
                {children}
            </QueryClientProvider>
        </ConfirmProvider>
    );

    return renderHook(
        () => useWfrpDraftForm({ campaignId: 'c1', rng: mulberry32(3) }),
        { wrapper }
    );
};

describe('useWfrpDraftForm canon5e', () => {
    beforeEach(() => {
        vi.stubGlobal('matchMedia', () => ({ matches: true }));
        vi.mocked(createWfrpDraft).mockClear();
    });

    const missing = (form: ReturnType<typeof setup>['result']) =>
        form.current.quiz.missing.map((m) => m.questionId);

    it('species skills belong to the skills step and open no species question', () => {
        const { result } = setup();

        expect(result.current.quiz.steps.map((s) => s.id)).toContain('skills');
        expect(missing(result)).not.toContain('species');
        expect(missing(result)).toContain('speciesSkills');

        act(() => result.current.canon?.speciesSkills.toggle('a', 2));
        expect(missing(result)).toContain('speciesSkills');

        act(() => result.current.canon?.speciesSkills.toggle('b', 2));
        expect(missing(result)).not.toContain('speciesSkills');
    });

    it('without a career neither skills nor talents look finished', () => {
        const { result } = setup();

        act(() => result.current.canon?.speciesSkills.toggle('a', 2));
        act(() => result.current.canon?.speciesSkills.toggle('b', 2));

        const { skills, talents } = result.current.quiz.progress;

        expect(skills.filled).toBeLessThan(skills.total);
        expect(talents.filled).toBeLessThan(talents.total);
    });

    it('a career bonus above the limit of the new mode blocks the step and goes down by one', () => {
        const { result } = setup();

        const bonus = () => result.current.canon?.distribution;

        act(() => result.current.career.roll());
        act(() => result.current.stats.roll());
        act(() => {
            for (let i = 0; i < 6; i++) bonus()?.step('ws', 1, 6);
        });
        expect(missing(result)).not.toContain('careerBonus');

        act(() => result.current.stats.setMode('rearranged'));

        expect(bonus()).toMatchObject({ values: { ws: 6 }, cap: 3 });
        expect(missing(result)).toContain('careerBonus');
        expect(result.current.stepErrors('stats')).toEqual([
            'STATS_DISTRIBUTION',
        ]);

        act(() => bonus()?.step('ws', -1, 3));
        expect(bonus()?.values.ws).toBe(5);

        act(() => bonus()?.step('int', 1, 3));
        expect(bonus()?.values).toMatchObject({ ws: 5, int: 0 });

        act(() => bonus()?.step('ws', -1, 3));
        act(() => bonus()?.step('ws', -1, 3));
        expect(missing(result)).not.toContain('careerBonus');
    });

    it('a career chosen after the dice opens the finished step again until its bonus is spent', () => {
        const { result } = setup();

        const done = () => {
            const { filled, total } = result.current.quiz.progress.stats;

            return filled === total;
        };

        act(() => result.current.stats.roll());
        expect(done()).toBe(true);

        act(() => result.current.career.roll());
        expect(done()).toBe(false);
        expect(missing(result)).toContain('careerBonus');

        act(() => {
            for (const key of ['ws', 'int', 'wp'] as const)
                for (let i = 0; i < 2; i++)
                    result.current.canon?.distribution.step(key, 1, 6);
        });
        expect(done()).toBe(true);
    });

    it('free points carry no career bonus, a rolled mode gives it back', () => {
        const { result } = setup();

        const bonus = () => result.current.canon?.distribution;

        act(() => result.current.career.roll());
        act(() => result.current.stats.roll());
        act(() => bonus()?.step('ws', 1, 6));
        act(() => result.current.stats.setMode('free'));

        expect(bonus()?.values).toEqual({});
        expect(missing(result)).not.toContain('careerBonus');

        act(() => result.current.stats.setMode('rolled'));

        expect(bonus()?.values).toEqual({ ws: 1 });
    });

    it('exposes career skills, talents and the distribution cap for the chosen career', () => {
        const { result } = setup();

        act(() => result.current.career.roll());

        const canon = result.current.canon;

        expect(canon?.careerSkills.options).toEqual(['x', 'y', 'z']);
        expect(canon?.careerTalent.options).toEqual(['f0', 'f1']);
        expect(canon?.distribution.keys).toEqual(['ws', 'int', 'wp']);
        expect(canon?.distribution.cap).toBe(6);
    });

    it('knows the talents one more pick would add nothing to', () => {
        const { result } = setup();

        const full = () =>
            ['f0', 'f1', 'f2', 'f3'].filter(result.current.talents.isFull);

        expect(full()).toEqual(['f0']);

        act(() => result.current.canon?.speciesTalents.set(0, 'f2'));
        expect(full()).toEqual(['f0', 'f2']);

        act(() => result.current.career.roll());
        act(() => result.current.canon?.careerTalent.set('f1'));
        expect(full()).toEqual(['f0', 'f2']);

        vi.stubGlobal('matchMedia', () => ({ matches: false }));
        act(() => result.current.talents.roll());
        expect(result.current.reveal.rolling).toBe(true);
        expect(full()).toEqual(['f0', 'f2']);

        act(() => result.current.reveal.skip());
        expect(full()).toEqual(['f0', 'f1', 'f2']);
    });

    it('career-bound picks reset when the career changes', () => {
        const { result } = setup();

        act(() => result.current.career.roll());
        act(() => {
            result.current.canon?.careerSkills.step('x', 1, 3);
            result.current.canon?.careerSkills.step('x', 1, 3);
        });
        expect(result.current.canon?.careerSkills.counts.x).toBe(2);

        act(() => result.current.career.setMode('free'));
        act(() => result.current.career.pick('other'));
        expect(result.current.canon?.careerSkills.counts.x).toBeUndefined();
    });
});
