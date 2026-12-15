// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PlacementStep } from '../PlacementStep';

import type { BattleMapProps } from '@/components/battle/map/battle-map-types';
import { useBattlePlacement } from '@/lib/hooks/battles';
import type { BattlePreparationParticipant } from '@/types/battle';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

vi.mock('@/components/battle/map', () => ({
    BattleMap: ({ map, participants, actions, view }: BattleMapProps) => (
        <div data-testid="map">
            {Array.from({ length: map.cols * map.rows }, (_, i) => {
                const x = i % map.cols;

                const y = Math.floor(i / map.cols);

                return (
                    <button
                        key={i}
                        type="button"
                        data-testid={`cell-${x}-${y}`}
                        data-mark={view?.marks?.get(`${x}:${y}`)}
                        onClick={() => actions?.onCellClick?.({ x, y })}
                        onMouseEnter={() => actions?.onCellHover?.({ x, y })}
                    />
                );
            })}
            {participants.map((p: BattleParticipant) => (
                <button
                    key={p.basicInfo.id}
                    type="button"
                    data-fx-participant={p.basicInfo.id}
                    data-testid={`token-${p.basicInfo.id}`}
                    data-at={`${p.battleData.position?.x},${p.battleData.position?.y}`}
                    onClick={() => actions?.onTokenClick?.(p.basicInfo.id)}
                />
            ))}
        </div>
    ),
}));

afterEach(cleanup);

const MAP: BattleMapConfig = {
    cols: 4,
    rows: 4,
    gridType: 'square',
    background: null,
    terrain: { '3:3': { kind: 'wall' } },
} as unknown as BattleMapConfig;

const LIST: BattlePreparationParticipant[] = [
    { id: 'u1', type: 'unit', side: 'enemy', quantity: 2 },
    { id: 'c1', type: 'character', side: 'ally' },
];

const roster = {
    units: [
        {
            id: 'u1',
            name: 'Orc',
            raceId: null,
            raceName: null,
            avatar: null,
            level: 1,
        },
    ],
    characters: [
        {
            id: 'c1',
            name: 'Mira',
            type: 'player',
            controlledBy: null,
            avatar: null,
        },
    ],
};

const sizeOf = () => 1;

function Harness({
    initial = LIST,
    map = MAP,
    ready = true,
}: {
    initial?: BattlePreparationParticipant[];
    map?: BattleMapConfig | null;
    ready?: boolean;
}) {
    const [list, setList] = useState(initial);

    const placement = useBattlePlacement({
        participants: { list, setList },
        map,
        sizeOf,
    });

    return (
        <PlacementStep
            placement={placement}
            map={map}
            roster={roster}
            sizeOf={sizeOf}
            setZones={() => undefined}
            ready={ready}
        />
    );
}

describe('PlacementStep', () => {
    it('shows the hint without a map or roster', () => {
        render(<Harness map={null} />);

        expect(screen.getByText('battleSetup.placement.needMap')).toBeTruthy();

        cleanup();

        render(<Harness initial={[]} />);

        expect(
            screen.getByText('battleSetup.placement.needRoster')
        ).toBeTruthy();
    });

    it('places a selected slot on a cell and shrinks the tray', () => {
        render(<Harness />);

        expect(screen.getAllByRole('listitem')).toHaveLength(3);

        fireEvent.click(screen.getAllByRole('button', { name: /select/ })[0]);
        fireEvent.click(screen.getByTestId('cell-1-1'));

        expect(screen.getAllByRole('listitem')).toHaveLength(2);
        expect(screen.getAllByTestId(/^token-/)).toHaveLength(1);
        expect(screen.getByTestId(/^token-/).getAttribute('data-at')).toBe(
            '1,1'
        );
    });

    it('ignores cell clicks with nothing selected', () => {
        render(<Harness />);

        fireEvent.click(screen.getByTestId('cell-1-1'));

        expect(screen.queryAllByTestId(/^token-/)).toHaveLength(0);
    });

    it('does not place on a blocked cell', () => {
        render(<Harness />);

        fireEvent.click(screen.getAllByRole('button', { name: /select/ })[0]);
        fireEvent.click(screen.getByTestId('cell-3-3'));

        expect(screen.queryAllByTestId(/^token-/)).toHaveLength(0);
    });

    it('moves a placed token: click the token, then a cell', () => {
        render(<Harness />);

        fireEvent.click(screen.getAllByRole('button', { name: /select/ })[0]);
        fireEvent.click(screen.getByTestId('cell-0-0'));
        fireEvent.click(screen.getByTestId(/^token-/));
        fireEvent.click(screen.getByTestId('cell-2-2'));

        expect(screen.getByTestId(/^token-/).getAttribute('data-at')).toBe(
            '2,2'
        );
    });

    it('ignores keys bubbling from focusable children', () => {
        render(<Harness />);

        fireEvent.click(screen.getAllByRole('button', { name: /select/ })[0]);
        fireEvent.click(screen.getByTestId('cell-0-0'));
        fireEvent.click(screen.getAllByRole('button', { name: /select/ })[0]);

        fireEvent.keyDown(screen.getByTestId('cell-2-2'), { key: 'Enter' });

        expect(screen.getAllByTestId(/^token-/)).toHaveLength(1);
    });

    it('announces only keyboard moves, starting at the first cell', () => {
        render(<Harness />);

        const live = () =>
            document.querySelector('[aria-live="polite"]')?.textContent;

        fireEvent.mouseEnter(screen.getByTestId('cell-2-2'));

        expect(live()).toBe('');

        const map = screen.getByRole('group', {
            name: 'battleSetup.placement.mapLabel',
        });

        fireEvent.keyDown(map, { key: 'ArrowRight' });

        expect(live()).toContain('"x":3');
    });

    it('places with the keyboard and announces the cell', () => {
        render(<Harness />);

        fireEvent.click(screen.getAllByRole('button', { name: /select/ })[0]);

        const map = screen.getByRole('group', {
            name: 'battleSetup.placement.mapLabel',
        });

        fireEvent.keyDown(map, { key: 'ArrowRight' });
        fireEvent.keyDown(map, { key: 'ArrowRight' });
        fireEvent.keyDown(map, { key: 'ArrowDown' });

        expect(
            document.querySelector('[aria-live="polite"]')?.textContent
        ).toContain('announce.cell');

        fireEvent.keyDown(map, { key: 'Enter' });

        expect(screen.getByTestId(/^token-/).getAttribute('data-at')).toBe(
            '1,1'
        );
        expect(
            document.querySelector('[aria-live="polite"]')?.textContent
        ).toContain('announce.placed');
    });

    it('clears the selection with Escape', () => {
        render(<Harness />);

        const select = screen.getAllByRole('button', { name: /select/ })[0];

        fireEvent.click(select);

        expect(select.getAttribute('aria-pressed')).toBe('true');

        fireEvent.keyDown(
            screen.getByRole('group', {
                name: 'battleSetup.placement.mapLabel',
            }),
            { key: 'Escape' }
        );

        expect(select.getAttribute('aria-pressed')).toBe('false');
    });

    it('disables auto placement with a hint until the map is ready', () => {
        const { rerender } = render(<Harness ready={false} />);

        const auto = screen.getByRole('button', {
            name: 'battleSetup.placement.auto',
        });

        expect(auto.hasAttribute('disabled')).toBe(true);
        expect(
            screen.getByText('battleSetup.placement.autoLoading')
        ).toBeTruthy();

        rerender(<Harness ready />);

        expect(auto.hasAttribute('disabled')).toBe(false);
        expect(
            screen.queryByText('battleSetup.placement.autoLoading')
        ).toBeNull();
    });

    it('auto-places everyone, then clear restores the tray', () => {
        render(<Harness />);

        fireEvent.click(
            screen.getByRole('button', { name: 'battleSetup.placement.auto' })
        );

        expect(screen.queryAllByRole('listitem')).toHaveLength(0);
        expect(screen.getAllByTestId(/^token-/)).toHaveLength(3);

        fireEvent.click(
            screen.getByRole('button', { name: 'battleSetup.placement.clear' })
        );

        expect(screen.getAllByRole('listitem')).toHaveLength(3);
        expect(screen.queryAllByTestId(/^token-/)).toHaveLength(0);
    });

    it('shows the off-map notice when starts fall outside the map', () => {
        render(
            <Harness
                initial={[
                    {
                        id: 'c1',
                        type: 'character',
                        side: 'ally',
                        starts: [{ x: 9, y: 9 }],
                    },
                ]}
            />
        );

        expect(screen.getByRole('status').textContent).toContain('outOfMap');
    });

    it('flags cells outside the own zone while a slot is selected, but still places', () => {
        const zoned = {
            ...MAP,
            startZones: { ally: [{ x: 0, y: 0, w: 2, h: 2 }], enemy: [] },
        } as BattleMapConfig;

        render(
            <Harness
                map={zoned}
                initial={[{ id: 'c1', type: 'character', side: 'ally' }]}
            />
        );

        fireEvent.click(screen.getAllByRole('button', { name: /select/ })[0]);
        fireEvent.mouseEnter(screen.getByTestId('cell-3-0'));

        expect(
            screen
                .getByRole('group', { name: 'battleSetup.placement.mapLabel' })
                .getAttribute('data-hint')
        ).toBe('outside-zone');

        fireEvent.click(screen.getByTestId('cell-3-0'));

        expect(screen.getByTestId(/^token-/).getAttribute('data-at')).toBe(
            '3,0'
        );
    });
});
