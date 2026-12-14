// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PlacementStep } from '../PlacementStep';

import { stubGridCtm } from '@/components/battle/map/__tests__/grid-pointer';
import { useBattlePlacement } from '@/lib/hooks/battles';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import ukMessages from '@/messages/uk/battleSetup.json';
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

function Harness({ initial = BASE }: { initial?: BattleMapConfig }) {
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
            ready
            setZones={(startZones) =>
                setMap(({ startZones: _z, ...m }) => (startZones ? { ...m, startZones } : m))
            }
        />
    );
}


const Z = ukMessages.placement.zones;

const A = ukMessages.placement.announce;

const fill = (tpl: string, vars: Record<string, string | number>) =>
    Object.entries(vars).reduce((s, [k, v]) => s.replace(`{${k}}`, String(v)), tpl);

const zoneRects = (c: HTMLElement, side: string) =>
    Array.from(c.querySelectorAll<SVGRectElement>(`rect[data-zone="${side}"]`));

const key = (k: string) => {
    const group = document.querySelector('[role="group"][tabindex="0"]') as HTMLElement;

    fireEvent.keyDown(group, { key: k });
};

const live = () => document.querySelector('[aria-live="polite"]')?.textContent;

function enterZoneMode(side: 'ally' | 'enemy' = 'ally') {
    fireEvent.click(screen.getByRole('button', { name: Z.draw[side] }));
}

describe('PlacementStep keyboard zone drawing', () => {
    it('arrows move the cursor, Enter twice adds a rect through the same logic and announces', () => {
        const { container } = render(<Harness />);

        enterZoneMode();
        key('ArrowRight');
        key('ArrowRight');

        expect(live()).toBe(fill(A.cell, { x: 2, y: 1 }));

        key('ArrowRight');
        key('ArrowDown');
        key('Enter');

        expect(live()).toBe(fill(Z.announce.anchor, { x: 3, y: 2 }));

        key('ArrowRight');
        key('ArrowDown');
        key('Enter');

        const [rect] = zoneRects(container, 'ally');

        expect(zoneRects(container, 'ally')).toHaveLength(1);
        expect(rect.getAttribute('width')).toBe(rect.getAttribute('height'));
        expect(live()).toBe(fill(Z.announce.added, { w: 2, h: 2 }));
    });

    it('corners in reverse order give the same normalized rect', () => {
        const { container } = render(<Harness />);

        enterZoneMode('enemy');
        key('ArrowRight');

        for (let i = 0; i < 3; i++) {
            key('ArrowRight');
            key('ArrowDown');
        }

        key('Enter');
        key('ArrowLeft');
        key('ArrowUp');
        key('Enter');

        expect(zoneRects(container, 'enemy')).toHaveLength(1);
        expect(live()).toBe(fill(Z.announce.added, { w: 2, h: 2 }));
    });

    it('Escape cancels the draft first, and a second Escape leaves zone mode', () => {
        const { container } = render(<Harness />);

        enterZoneMode();
        key('ArrowRight');
        key('Enter');
        key('Escape');

        expect(live()).toBe(Z.announce.cancelled);

        key('ArrowRight');
        key('Enter');

        expect(zoneRects(container, 'ally')).toHaveLength(0);

        key('Escape');
        key('Escape');

        expect(screen.getByRole('button', { name: Z.draw.ally }).getAttribute('aria-pressed')).toBe('false');
        expect(zoneRects(container, 'ally')).toHaveLength(0);
    });

    it('announces the limit when the side is full', () => {
        const rects = Array.from({ length: 8 }, (_, i) => ({ x: i % 6, y: Math.floor(i / 6), w: 1, h: 1 }));

        render(<Harness initial={{ ...BASE, startZones: { ally: rects, enemy: [] } }} />);

        enterZoneMode();
        key('ArrowRight');
        key('Enter');
        key('Enter');

        expect(live()).toBe(fill(Z.full, { max: 8 }));
    });
});

describe('PlacementStep tokens carry no HP bar or hover tip', () => {
    it('auto placed filler tokens render without a map HUD', () => {
        const { container } = render(<Harness />);

        stubGridCtm(container);
        fireEvent.click(screen.getByRole('button', { name: ukMessages.placement.auto }));

        expect(container.querySelector('[data-fx-participant]')).not.toBeNull();
        expect(container.querySelector('[data-map-hud]')).toBeNull();
    });
});
