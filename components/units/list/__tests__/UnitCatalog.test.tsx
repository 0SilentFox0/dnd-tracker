// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/units/list/card/UnitCard', () => ({
    UnitCard: ({ unit }: { unit: { id: string; name: string } }) => (
        <div data-testid="unit-card">{unit.name}</div>
    ),
}));
vi.mock('@/components/units/list/UnitGroupDialog', () => ({ UnitGroupDialog: () => null }));
vi.mock('@/lib/hooks/units/useUnitSpellIndex', () => ({ useUnitSpellIndex: () => () => undefined }));

import { UnitCatalog } from '@/components/units/list/UnitCatalog';
import { UNIT_DRAG_TYPE } from '@/lib/utils/units/drag';
import type { UnitRaceGroup } from '@/lib/utils/units/group-units';
import type { Unit } from '@/types/units';

afterEach(cleanup);

const mkUnits = (n: number, prefix: string, raceId: string): Unit[] =>
    Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, name: `${prefix}${i}`, raceId, level: 1 }) as Unit);

const mkGroup = (key: string, units: Unit[]): UnitRaceGroup =>
    ({
        key,
        label: key,
        race: null,
        icon: null,
        defaultIcon: null,
        customName: key,
        total: units.length,
        tiers: [{ level: 1, units }],
    }) as UnitRaceGroup;

function setup(groups: UnitRaceGroup[], open: string[] = []) {
    const drop = vi.fn();

    const setOpen = vi.fn();

    const list = {
        units: groups.flatMap(g => g.tiers.flatMap(t => t.units)),
        view: { groups, open, setOpen, chips: [] },
        filter: { query: '' },
        actions: { deleteUnit: vi.fn(), drop },
    };

    render(<UnitCatalog campaignId="c1" list={list as never} />);

    return { drop, setOpen };
}

describe('UnitCatalog', () => {
    it('shows every group in the rail with its count', () => {
        setup([mkGroup('r1', mkUnits(3, 'g', 'r1')), mkGroup('r2', mkUnits(2, 'u', 'r2'))]);
        expect(screen.getByRole('treeitem', { name: /r1/ }).textContent).toContain('3');
        expect(screen.getByRole('treeitem', { name: /r2/ }).textContent).toContain('2');
    });

    it('renders all cards for a small list', () => {
        setup([mkGroup('r1', mkUnits(3, 'g', 'r1')), mkGroup('r2', mkUnits(2, 'u', 'r2'))]);
        expect(screen.getAllByTestId('unit-card')).toHaveLength(5);
    });

    it('filters the grid to the selected rail group', () => {
        setup([mkGroup('r1', mkUnits(3, 'g', 'r1')), mkGroup('r2', mkUnits(2, 'u', 'r2'))]);
        fireEvent.click(screen.getByRole('treeitem', { name: /r2/ }));
        expect(screen.getAllByTestId('unit-card')).toHaveLength(2);
    });

    it('opens only the first group above the collapse threshold', () => {
        setup([mkGroup('r1', mkUnits(40, 'g', 'r1')), mkGroup('r2', mkUnits(21, 'u', 'r2'))]);
        expect(screen.getAllByTestId('unit-card')).toHaveLength(40);
    });

    it('lets the user close the default-open group', async () => {
        setup([mkGroup('r1', mkUnits(40, 'g', 'r1')), mkGroup('r2', mkUnits(21, 'u', 'r2'))]);
        fireEvent.click(screen.getAllByRole('button', { expanded: true })[0]);
        await waitFor(() => expect(screen.queryAllByTestId('unit-card')).toHaveLength(0));
    });

    it('opens a second group through its toggle', () => {
        setup([mkGroup('r1', mkUnits(40, 'g', 'r1')), mkGroup('r2', mkUnits(21, 'u', 'r2'))]);
        fireEvent.click(screen.getAllByRole('button', { expanded: false })[0]);
        expect(screen.getAllByTestId('unit-card')).toHaveLength(61);
    });

    it('moves a unit dropped on a rail item', () => {
        const { drop } = setup([mkGroup('r1', mkUnits(1, 'g', 'r1')), mkGroup('r2', mkUnits(1, 'u', 'r2'))]);

        const payload = JSON.stringify({ unitId: 'g0', raceId: 'r1', level: 1 });

        fireEvent.drop(screen.getByRole('treeitem', { name: /r2/ }), {
            dataTransfer: { types: [UNIT_DRAG_TYPE], getData: () => payload },
        });
        expect(drop).toHaveBeenCalledWith('g0', { raceId: 'r2' });
    });

    it('falls back to all when the selected group disappears', () => {
        const groups = [mkGroup('r1', mkUnits(1, 'g', 'r1')), mkGroup('r2', mkUnits(1, 'u', 'r2'))];

        const { drop } = setup(groups);

        expect(drop).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('treeitem', { name: /r2/ }));
        cleanup();
        setup([groups[0]]);
        expect(screen.getAllByTestId('unit-card')).toHaveLength(1);
    });
});
