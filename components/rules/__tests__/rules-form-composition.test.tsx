// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RulesForm } from '../RulesForm';

import '@/components/ui/__tests__/match-media';
import '@/components/systems/registry';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const mocks = vi.hoisted(() => ({
    system: { key: 'dnd5e' } as { key: string; modules?: string[] },
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
    usePathname: () => '/rules',
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/lib/hooks/campaigns/rules/useRemoveCustomCondition', () => ({
    useRemoveCustomCondition: () => ({
        remove: vi.fn(),
        isPending: false,
        usage: null,
        closeUsage: vi.fn(),
    }),
}));
vi.mock('@/lib/hooks/campaigns/rules/useCampaignModules', () => ({
    useCampaignModules: () => ({
        toggles: [],
        toggle: vi.fn(),
        isPending: false,
    }),
}));
vi.mock('@/lib/hooks/campaigns/rules/useCampaignRules', () => ({
    useCampaignRules: () => ({
        data: {
            ...DEFAULT_RULES,
            actions: { ...DEFAULT_RULES.actions, enabled: true },
            system: mocks.system,
        },
        isLoading: false,
    }),
    useUpdateCampaignRules: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

afterEach(cleanup);

const LABELS: Record<string, string> = {
    deathSaves: 'rulesDeathSaves',
    heroScaling: 'rulesHeroScaling',
};

const tab = (key: string) =>
    screen.queryByRole('tab', {
        name: LABELS[key]
            ? `${LABELS[key]}.label`
            : `rules.mechanics.${key}.label`,
    });

describe('RulesForm tabs follow the composition sections', () => {
    it('homm preset: module sections are tabs', () => {
        mocks.system = { key: 'homm' };
        renderWithConfirm(<RulesForm campaignId="c1" title="T" />);

        expect(tab('deathSaves')).toBeTruthy();
        expect(tab('heroScaling')).toBeTruthy();
        expect(tab('criticals')).toBeTruthy();
    });

    it('without the deathsaves and heroscaling modules those tabs disappear', () => {
        mocks.system = { key: 'dnd5e', modules: ['-deathsaves'] };
        renderWithConfirm(<RulesForm campaignId="c1" title="T" />);

        expect(tab('deathSaves')).toBeNull();
        expect(tab('heroScaling')).toBeNull();
        expect(tab('criticals')).toBeTruthy();
    });

    it('wfrp shows no d20 tabs', () => {
        mocks.system = { key: 'wfrp' };
        renderWithConfirm(<RulesForm campaignId="c1" title="T" />);

        expect(tab('criticals')).toBeNull();
        expect(tab('tables')).toBeTruthy();
    });
});
