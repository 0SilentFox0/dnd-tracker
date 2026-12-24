// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { BattleMap } from '@/components/battle/map';
import { revealToken } from '@/lib/hooks/battle';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

enableRealIntl();

let avail = { width: 800, height: 600 };

class RO {
    constructor(
        private cb: (entries: { contentRect: typeof avail }[]) => void
    ) {}
    observe() {
        this.cb([{ contentRect: avail }]);
    }
    disconnect() {}
    unobserve() {}
}

beforeAll(() => {
    vi.stubGlobal('ResizeObserver', RO);
});

afterEach(() => {
    cleanup();
    avail = { width: 800, height: 600 };
});

const base = createMockParticipant();

const at = (id: string, x: number, y: number): BattleParticipant => ({
    ...base,
    basicInfo: { ...base.basicInfo, id, name: id, avatar: undefined },
    battleData: { ...base.battleData, position: { x, y } },
});

const map = (cols: number, rows: number): BattleMapConfig => ({
    cols,
    rows,
    background: null,
    opacity: 0.3,
});

const rect = (left: number, top: number, width: number, height: number) =>
    new DOMRect(left, top, width, height);

describe('BattleMap — revealToken', () => {
    it('scrolls the wrapper to the token when the map scrolls natively', () => {
        avail = { width: 400, height: 600 };

        const { container } = render(
            <BattleMap
                phone
                map={map(16, 8)}
                participants={[at('h', 0, 0), at('e', 3, 2)]}
            />
        );

        const outer = container.querySelector('[data-fx-clip]')
            ?.parentElement as HTMLElement;

        const token = container.querySelector(
            '[data-fx-participant="e"][data-fx-anchor="map"]'
        ) as HTMLElement;

        outer.scrollBy = vi.fn() as typeof outer.scrollBy;
        outer.getBoundingClientRect = () => rect(10, 20, 800, 600);
        token.getBoundingClientRect = () => rect(700, 500, 40, 60);

        act(() => revealToken('nobody'));
        expect(outer.scrollBy).not.toHaveBeenCalled();

        act(() => revealToken('e'));
        expect(outer.scrollBy).toHaveBeenCalledTimes(1);
        expect(outer.scrollBy).toHaveBeenCalledWith({
            left: 310,
            top: 210,
            behavior: 'smooth',
        });
    });

    it('flies the camera to the token on a big map and ignores an unknown one', async () => {
        const { container } = render(
            <BattleMap
                map={map(100, 100)}
                participants={[at('h', 4, 4), at('e', 95, 95)]}
            />
        );

        const offset = () => {
            const { transform } = (
                container.querySelector('[data-map-content]') as HTMLElement
            ).style;

            const [x, y] = [...transform.matchAll(/-?\d+(?:\.\d+)?(?=px)/g)].map(
                (m) => Number(m[0])
            );

            return { x, y };
        };

        const zoomIn = screen.getByRole('button', { name: 'Збільшити мапу' });

        // the opening camera is set in an animation frame
        await act(
            () =>
                new Promise<void>((done) =>
                    requestAnimationFrame(() =>
                        requestAnimationFrame(() => done())
                    )
                )
        );

        for (let i = 0; i < 4; i++) fireEvent.click(zoomIn);

        const start = offset();

        act(() => revealToken('nobody'));
        expect(offset()).toEqual(start);

        act(() => revealToken('e'));
        expect(offset()).toEqual(start);
        await waitFor(() => {
            expect(offset().x).toBeLessThan(start.x);
            expect(offset().y).toBeLessThan(start.y);
        });

        const far = offset();

        act(() => revealToken('h'));
        await waitFor(() => {
            expect(offset().x).toBeGreaterThan(far.x);
            expect(offset().y).toBeGreaterThan(far.y);
        });
    });
});
