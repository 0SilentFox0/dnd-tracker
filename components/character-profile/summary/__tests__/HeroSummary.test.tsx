// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { sheetFixture } from '@/components/character-profile/__tests__/sheet-fixture';
import { HeroSummary } from '@/components/character-profile/summary/HeroSummary';
import type { CharacterSheet } from '@/types/character-sheet';

const mocks = vi.hoisted(() => ({
    sheet: null as CharacterSheet | null,
    ui: { QuickChecks: undefined as unknown },
}));

vi.mock('@/lib/hooks/characters', () => ({
    useCharacterSheetSummary: () => ({ data: mocks.sheet }),
    useSlotToggle: () => ({ isPending: false, setCurrent: vi.fn() }),
}));
vi.mock('@/lib/hooks/systems', () => ({
    useCampaignSystem: () => ({ system: { key: 'dnd5e', modules: [] } }),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/components/systems', () => ({
    systemUiOf: () => ({
        hideProgression: true,
        StatsTab: () => <div data-testid="stats" />,
        QuickChecks: mocks.ui.QuickChecks,
    }),
}));
vi.mock('@/components/character-profile/sheet/SheetRollProvider', () => ({
    SheetRollProvider: ({ children }: { children: React.ReactNode }) =>
        children,
    useSheetRoll: () => ({ onRoll: vi.fn(), canRoll: false }),
}));

afterEach(() => {
    cleanup();
    mocks.ui.QuickChecks = undefined;
});

const withRest = (hp: { current: number; max: number; temp: number }) =>
    ({
        ...sheetFixture,
        slots: [],
        rest: {
            persist: true,
            hp,
            charges: [],
            xp: null,
        },
    }) as unknown as CharacterSheet;

const renderSummary = (inBattle = false) =>
    render(<HeroSummary campaignId="c1" characterId="h1" inBattle={inBattle} />);

describe('HeroSummary', () => {
    it('shows a skeleton while the sheet loads', () => {
        mocks.sheet = null;
        renderSummary();

        expect(screen.queryByTestId('stats')).toBeNull();
    });

    it('shows HP from rest.hp outside battle and hides it in battle', () => {
        mocks.sheet = withRest({ current: 7, max: 12, temp: 0 });
        renderSummary();
        expect(screen.getByText(/7\/12/)).toBeTruthy();
        cleanup();
        renderSummary(true);
        expect(screen.queryByText(/7\/12/)).toBeNull();
    });

    it('renders the system quick checks only when the slot exists', () => {
        mocks.sheet = withRest({ current: 1, max: 1, temp: 0 });
        renderSummary();
        expect(screen.queryByTestId('quick')).toBeNull();
        cleanup();
        mocks.ui.QuickChecks = function Quick() {
            return <div data-testid="quick" />;
        };
        renderSummary();
        expect(screen.getByTestId('quick')).toBeTruthy();
    });

    it('hides resources when there are no slots, pact or charges', () => {
        mocks.sheet = withRest({ current: 1, max: 1, temp: 0 });
        renderSummary();
        expect(screen.queryByTestId('hero-resources')).toBeNull();
        cleanup();
        mocks.sheet = {
            ...mocks.sheet,
            slots: [{ level: 1, count: 2, current: 1 }],
        };
        renderSummary();
        expect(screen.getByTestId('hero-resources')).toBeTruthy();
    });
});
