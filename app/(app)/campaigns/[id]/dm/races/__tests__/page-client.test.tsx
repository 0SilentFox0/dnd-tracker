// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    list: {} as Record<string, unknown>,
    select: vi.fn(),
    setQuery: vi.fn(),
}));

vi.mock('@/lib/hooks/races', () => ({ useRacesList: () => h.list }));
vi.mock('@/components/systems', () => ({ systemUiOf: () => ({}) }));
vi.mock('@/components/races/RaceRow', () => ({
    RaceRow: ({ race }: { race: { name: string } }) => <p>{race.name}</p>,
}));
vi.mock('@/components/races/CreateRaceDialog', () => ({
    CreateRaceDialog: () => null,
}));
vi.mock('@/components/onboarding/OnboardingHint', () => ({
    OnboardingHint: () => null,
}));
vi.mock('@/components/content-import/shared/ContentTransferButtons', () => ({
    ContentTransferButtons: () => null,
}));

import { DMRacesPageClient } from '../page-client';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

const elf = { id: 'a', name: 'Elf' };

function setList(over: Record<string, unknown> = {}) {
    h.list = {
        races: [elf],
        visible: [elf],
        total: 1,
        isLoading: false,
        leavingIds: new Set<string>(),
        groups: [{ name: 'Fey', items: [elf] }],
        stats: { races: 1, traits: 5, types: 1 },
        rail: { selected: null, select: h.select },
        search: { query: { value: '', set: h.setQuery }, isActive: false },
        createDialog: { open: false, setOpen: vi.fn(), status: {} },
        actions: { createRace: vi.fn(), deleteRace: vi.fn() },
        ...over,
    };
}

const system = { key: 'dnd5e' } as never;

describe('DMRacesPageClient', () => {
    beforeEach(() => setList());
    afterEach(cleanup);

    it('shows the banner stats, type rail and rows', () => {
        render(<DMRacesPageClient campaignId="c" system={system} />);
        expect(screen.getByRole('group').textContent).toContain('5');
        expect(screen.getByRole('tree').textContent).toContain('Fey');
        expect(screen.getByText('Elf')).toBeTruthy();
        fireEvent.click(screen.getByRole('treeitem', { name: /Fey/ }));
        expect(h.select).toHaveBeenCalledWith('Fey');
    });

    it('hides banner and rail when there are no races', () => {
        setList({ races: [], visible: [], total: 0, groups: [] });
        render(<DMRacesPageClient campaignId="c" system={system} />);
        expect(screen.queryByRole('group')).toBeNull();
        expect(screen.getByText('Ще немає рас')).toBeTruthy();
    });

    it('omits the rail when no race has a type', () => {
        setList({ stats: { races: 1, traits: 0, types: 0 } });
        render(<DMRacesPageClient campaignId="c" system={system} />);
        expect(screen.queryByRole('tree')).toBeNull();
    });
});
