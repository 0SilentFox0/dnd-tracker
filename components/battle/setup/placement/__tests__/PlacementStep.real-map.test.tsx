// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PlacementStep } from '../PlacementStep';

import { clickCell, pressCell } from '@/components/battle/map/__tests__/grid-pointer';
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

const MAP = {
    cols: 4,
    rows: 4,
    background: null,
    opacity: 0.3,
} as BattleMapConfig;

const LIST: BattlePreparationParticipant[] = [
    { id: 'c1', type: 'character', side: 'ally' },
];

function Harness() {
    const [list, setList] = useState(LIST);

    const placement = useBattlePlacement({
        participants: { list, setList },
        map: MAP,
        sizeOf: () => 1,
    });

    return (
        <PlacementStep
            placement={placement}
            map={MAP}
            roster={{
                units: [],
                characters: [
                    { id: 'c1', name: 'Mira', type: 'player', controlledBy: null, avatar: null },
                ],
            }}
            sizeOf={() => 1}
            setZones={() => {}}
            ready
        />
    );
}

const token = (c: HTMLElement) =>
    c.querySelector('[data-fx-participant="character:c1#0"]') as HTMLElement;

const left = (c: HTMLElement) => token(c).closest<HTMLElement>('[style*="left"]')?.style.left;

describe('PlacementStep on the real BattleMap', () => {
    it('places from the tray, then moves the selected token with a cell click', () => {
        const { container } = render(<Harness />);

        fireEvent.click(screen.getByRole('button', { name: /Mira/ }));
        clickCell(container, { x: 0, y: 0 });

        expect(token(container)).not.toBeNull();

        const before = left(container);

        expect(before).toBeDefined();

        fireEvent.click(token(container));
        clickCell(container, { x: 2, y: 1 });

        expect(left(container)).not.toBe(before);
    });

    it('moves a selected token by a real pointer drag through the grid hit layer', () => {
        const { container } = render(<Harness />);

        fireEvent.click(screen.getByRole('button', { name: /Mira/ }));
        clickCell(container, { x: 0, y: 0 });

        const before = left(container);

        expect(before).toBeDefined();

        fireEvent.click(token(container));

        const hit = container.querySelector('[data-grid-hit]') as Element;

        pressCell(container, { x: 0, y: 0 });
        fireEvent.pointerMove(hit, {
            pointerId: 1,
            clientX: 2.5 * UNIT,
            clientY: 1.5 * UNIT,
        });
        fireEvent.pointerUp(hit, {
            pointerId: 1,
            clientX: 2.5 * UNIT,
            clientY: 1.5 * UNIT,
        });

        expect(left(container)).not.toBe(before);
    });
});
