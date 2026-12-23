// @vitest-environment happy-dom

import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useWfrpDraftForm } from '../useWfrpDraftForm';

import '@/lib/test/install-systems';
import { mulberry32 } from '@/lib/utils/common/rng';
import { createWfrpDraft } from '@/systems/wfrp/api/characters';
import { DEFAULT_ADVANCEMENT_RULES } from '@/systems/wfrp/rules/advancement/rules';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock('@/systems/wfrp/api/characters', () => ({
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

vi.mock('@/systems/wfrp/hooks/careers', () => ({
    useCareers: () => ({
        data: [{ id: 'ca', name: 'A', tiers: [tier, tier, tier, tier] }],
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
    mods: {},
    move: 4,
    fate: 2,
    extraWounds: 0,
    talents: [],
    randomTalentCount: 0,
    randomTalents: [],
    careerTable: [{ max: 100, careerId: 'ca' }],
    skillPicks: { count: 2, options: ['a', 'b', 'c'] },
};

vi.mock('@/lib/hooks/races', () => ({
    useRaces: () => ({ data: [{ id: 'r1', name: 'Human' }], isPending: false }),
}));

vi.mock('@/systems/wfrp/hooks/useRaceProfiles', () => ({
    useRaceProfiles: () => ({
        data: [{ raceId: 'r1', profile }],
        isPending: false,
    }),
}));

const setup = () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={new QueryClient()}>
            {children}
        </QueryClientProvider>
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
        expect(missing(result)).not.toContain('stats');

        act(() => result.current.stats.setMode('rearranged'));

        expect(bonus()).toMatchObject({ values: { ws: 6 }, cap: 3 });
        expect(missing(result)).toContain('stats');
        expect(result.current.stepErrors('stats')).toEqual([
            'STATS_DISTRIBUTION',
        ]);

        act(() => bonus()?.step('ws', -1, 3));
        expect(bonus()?.values.ws).toBe(5);

        act(() => bonus()?.step('int', 1, 3));
        expect(bonus()?.values).toMatchObject({ ws: 5, int: 0 });

        act(() => bonus()?.step('ws', -1, 3));
        act(() => bonus()?.step('ws', -1, 3));
        expect(missing(result)).not.toContain('stats');
    });

    it('free points carry no career bonus, a rolled mode gives it back', () => {
        const { result } = setup();

        const bonus = () => result.current.canon?.distribution;

        act(() => result.current.career.roll());
        act(() => result.current.stats.roll());
        act(() => bonus()?.step('ws', 1, 6));
        act(() => result.current.stats.setMode('free'));

        expect(bonus()?.values).toEqual({});
        expect(missing(result)).not.toContain('stats');

        act(() => result.current.stats.setMode('rolled'));

        expect(bonus()?.values).toEqual({ ws: 1 });
    });

    it('exposes career skills, talents, trappings and the distribution cap for the chosen career', () => {
        const { result } = setup();

        act(() => result.current.career.roll());

        const canon = result.current.canon;

        expect(canon?.careerSkills.options).toEqual(['x', 'y', 'z']);
        expect(canon?.careerTalent.options).toEqual(['f0', 'f1']);
        expect(canon?.trappings).toEqual(['Rope']);
        expect(canon?.distribution.keys).toEqual(['ws', 'int', 'wp']);
        expect(canon?.distribution.cap).toBe(6);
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
