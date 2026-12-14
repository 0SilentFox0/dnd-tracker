// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PlacementStep } from '../PlacementStep';

import { pressCell, stubGridCtm } from '@/components/battle/map/__tests__/grid-pointer';
import { useBattlePlacement } from '@/lib/hooks/battles';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { UNIT } from '@/lib/utils/battle/grid';
import type { BattlePreparationParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

enableRealIntl();

class RO {
    constructor(private cb: (e: { contentRect: { width: number; height: number } }[]) => void) {}
    observe() {
        this.cb([{ contentRect: { width: 800, height: 600 } }]);
    }
    disconnect() {}
    unobserve() {}
}

vi.stubGlobal('ResizeObserver', RO);

afterEach(cleanup);

const BASE = { cols: 6, rows: 6, background: null, opacity: 0.3 } as BattleMapConfig;

const LIST: BattlePreparationParticipant[] = [{ id: 'c1', type: 'character', side: 'ally' }];

function Harness({ initial = BASE, editable = true }: { initial?: BattleMapConfig; editable?: boolean }) {
    const [map, setMap] = useState(initial);

    const [list, setList] = useState(LIST);

    const placement = useBattlePlacement({
        participants: { list, setList },
        map,
        sizeOf: () => 1,
    });

    return (
        <PlacementStep
            placement={placement}
            map={map}
            roster={{
                units: [],
                characters: [
                    { id: 'c1', name: 'Mira', type: 'player', controlledBy: null, avatar: null },
                ],
            }}
            sizeOf={() => 1}
            setZones={
                editable
                    ? (startZones) =>
                          setMap(({ startZones: _z, ...m }) => (startZones ? { ...m, startZones } : m))
                    : undefined
            }
        />
    );
}

const at = (x: number, y: number) => ({
    pointerId: 1,
    clientX: (x + 0.5) * UNIT,
    clientY: (y + 0.5) * UNIT,
});

function stroke(c: HTMLElement, from: [number, number], to: [number, number]) {
    stubGridCtm(c);
    pressCell(c, { x: from[0], y: from[1] });
    fireEvent.pointerMove(window, at(...to));
    fireEvent.pointerUp(window, at(...to));
}

const zoneRects = (c: HTMLElement, side: string) =>
    Array.from(c.querySelectorAll<SVGRectElement>(`rect[data-zone="${side}"]`));

describe('PlacementStep zone drawing on the real BattleMap', () => {
    it('a stroke in zone mode adds a rect of that side and lists it', () => {
        const { container } = render(<Harness />);

        fireEvent.click(screen.getByRole('button', { name: 'Зона партії' }));
        stroke(container, [1, 1], [3, 2]);

        const [rect] = zoneRects(container, 'ally');

        expect(zoneRects(container, 'ally')).toHaveLength(1);
        expect(rect.getAttribute('x')).toBe(String(UNIT));
        expect(rect.getAttribute('y')).toBe(String(UNIT));
        expect(rect.getAttribute('width')).toBe(String(3 * UNIT));
        expect(rect.getAttribute('height')).toBe(String(2 * UNIT));
        expect(zoneRects(container, 'enemy')).toHaveLength(0);
        expect(screen.getAllByRole('listitem').some((li) => li.hasAttribute('data-zone-item'))).toBe(true);
    });

    it('removes a zone from the list and clears all zones', () => {
        const { container } = render(<Harness />);

        fireEvent.click(screen.getByRole('button', { name: 'Зона партії' }));
        stroke(container, [0, 0], [1, 1]);
        fireEvent.click(screen.getByRole('button', { name: 'Зона ворогів' }));
        stroke(container, [4, 4], [5, 5]);

        expect(zoneRects(container, 'enemy')).toHaveLength(1);

        const list = screen.getByRole('list', { name: 'Зони старту' });

        fireEvent.click(within(list).getByRole('button', { name: /ворогів 1/ }));

        expect(zoneRects(container, 'enemy')).toHaveLength(0);
        expect(zoneRects(container, 'ally')).toHaveLength(1);

        fireEvent.click(screen.getByRole('button', { name: 'Прибрати зони' }));

        expect(zoneRects(container, 'ally')).toHaveLength(0);
    });

    it('zone mode blocks placement; Escape leaves it and placement works again', () => {
        const { container } = render(<Harness />);

        fireEvent.click(screen.getByRole('button', { name: /Mira/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Зона партії' }));
        stubGridCtm(container);
        fireEvent.click(container.querySelector('[data-grid-hit]') as Element, {
            clientX: 0.5 * UNIT,
            clientY: 0.5 * UNIT,
        });

        expect(container.querySelector('[data-fx-participant]')).toBeNull();

        fireEvent.keyDown(screen.getByRole('group', { name: 'Карта розстановки' }), { key: 'Escape' });

        expect(screen.getByRole('button', { name: 'Зона партії' }).getAttribute('aria-pressed')).toBe('false');

        fireEvent.click(container.querySelector('[data-grid-hit]') as Element, {
            clientX: 0.5 * UNIT,
            clientY: 0.5 * UNIT,
        });

        expect(container.querySelector('[data-fx-participant]')).not.toBeNull();
    });

    it('shows existing zones read-only and hides the toolbar when zones are not editable', () => {
        const zones = { ally: [{ x: 0, y: 0, w: 2, h: 2 }], enemy: [] };

        const { container } = render(<Harness initial={{ ...BASE, startZones: zones }} editable={false} />);

        expect(zoneRects(container, 'ally')).toHaveLength(1);
        expect(screen.queryByRole('button', { name: 'Зона партії' })).toBeNull();
    });

    it('the 9th zone of a side is not added and a notice shows; the other side is separate', () => {
        const rects = Array.from({ length: 8 }, (_, i) => ({ x: i % 6, y: Math.floor(i / 6), w: 1, h: 1 }));

        const { container } = render(
            <Harness initial={{ ...BASE, startZones: { ally: rects, enemy: [] } }} />
        );

        fireEvent.click(screen.getByRole('button', { name: 'Зона партії' }));
        stroke(container, [3, 4], [4, 5]);

        expect(zoneRects(container, 'ally')).toHaveLength(8);
        expect(screen.getByText(/Досягнуто ліміт: 8/).getAttribute('role')).toBe('status');

        fireEvent.click(screen.getByRole('button', { name: /Видалити зону партії 1/ }));

        expect(screen.queryByText(/Досягнуто ліміт/)).toBeNull();

        stroke(container, [3, 4], [4, 5]);

        expect(zoneRects(container, 'ally')).toHaveLength(8);

        fireEvent.click(screen.getByRole('button', { name: 'Зона ворогів' }));
        stroke(container, [0, 5], [1, 5]);

        expect(zoneRects(container, 'enemy')).toHaveLength(1);
        expect(screen.queryByText(/Досягнуто ліміт/)).toBeNull();
    });
});
