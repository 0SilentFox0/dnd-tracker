// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ArtStampsLayer } from '../ArtStampsLayer';

import type { EditorStamps } from '@/lib/hooks/battle-maps';
import type { BattleMapConfig } from '@/types/battle-grid';

vi.mock('../svg-point', () => ({
    svgPoint: (e: { clientX: number; clientY: number }) => ({ x: e.clientX, y: e.clientY }),
}));

afterEach(cleanup);

const map = { cols: 8, rows: 8, gridType: 'square' } as BattleMapConfig;

const stamp = {
    id: 's1',
    asset: 'altar',
    x: 150,
    y: 150,
    rot: 0,
    scale: 1,
    flip: false,
    z: 0,
};

const setup = () => {
    const parentDown = vi.fn();

    const api = {
        selectedId: null,
        select: vi.fn(),
        update: vi.fn(),
        asset: null,
        ghost: { rot: 0, flip: false },
        showAllBlocking: false,
    } as unknown as EditorStamps;

    const { container } = render(
        <div onPointerDown={parentDown}>
            <svg>
                <ArtStampsLayer
                    stamps={[stamp]}
                    map={map}
                    editing={{ mode: 'stamp-select', api }}
                />
            </svg>
        </div>
    );

    const surface = container.querySelector('[data-art-stamps-surface]') as SVGRectElement;

    surface.setPointerCapture = vi.fn();

    return { parentDown, api, surface };
};

describe('ArtStampsLayer select mode', () => {
    it('keeps a pointerdown on a stamp away from the camera pan', () => {
        const { parentDown, api, surface } = setup();

        fireEvent.pointerDown(surface, { pointerId: 1, clientX: 150, clientY: 150 });
        expect(api.select).toHaveBeenCalledWith('s1');
        expect(parentDown).not.toHaveBeenCalled();
    });

    it('lets a pointerdown on empty space bubble so the map can pan', () => {
        const { parentDown, api, surface } = setup();

        fireEvent.pointerDown(surface, { pointerId: 1, clientX: 700, clientY: 700 });
        expect(api.select).toHaveBeenCalledWith(null);
        expect(parentDown).toHaveBeenCalledTimes(1);
    });
});

describe('ArtStampsLayer keys, wheel and handles', () => {
    const mount = (
        mode: 'stamp' | 'stamp-select',
        patch: Partial<EditorStamps> = {},
        wasDragged?: () => boolean
    ) => {
        const api = {
            selectedId: 's1',
            select: vi.fn(),
            update: vi.fn(),
            place: vi.fn(),
            remove: vi.fn(),
            rotateGhost: vi.fn(),
            asset: null,
            ghost: { rot: 0, flip: false },
            showAllBlocking: false,
            ...patch,
        } as unknown as EditorStamps;

        const { container, unmount } = render(
            <svg>
                <ArtStampsLayer
                    stamps={[stamp]}
                    map={map}
                    editing={{ mode, api }}
                    wasDragged={wasDragged}
                />
            </svg>
        );

        const find = (selector: string) =>
            container.querySelector(selector) as SVGElement;

        const grab = (selector: string) => {
            const el = find(selector);

            el.setPointerCapture = vi.fn();
            el.releasePointerCapture = vi.fn();
            el.hasPointerCapture = () => true;

            return el;
        };

        return { api, container, unmount, find, grab };
    };

    it('the wheel scales the selected stamp and is a page scroll without one', () => {
        const picked = mount('stamp-select');

        expect(
            fireEvent.wheel(picked.find('[data-art-stamps-surface]'), {
                deltaY: -1,
            })
        ).toBe(false);
        expect(picked.api.update).toHaveBeenCalledWith(
            's1',
            { scale: 1.1 },
            'stamp-wheel:s1:0'
        );
        picked.unmount();

        const idle = mount('stamp-select', { selectedId: null });

        expect(
            fireEvent.wheel(idle.find('[data-art-stamps-surface]'), {
                deltaY: -1,
            })
        ).toBe(true);
        expect(idle.api.update).not.toHaveBeenCalled();
    });

    it('keys act on the selected stamp, or on the ghost while placing', () => {
        const picked = mount('stamp-select');

        fireEvent.keyDown(window, { code: 'KeyR', key: 'r' });
        expect(picked.api.update).toHaveBeenCalledWith('s1', { rot: 15 });
        fireEvent.keyDown(window, { code: 'Delete', key: 'Delete' });
        expect(picked.api.remove).toHaveBeenCalledWith('s1');
        picked.unmount();

        fireEvent.keyDown(window, { code: 'KeyR', key: 'r' });
        expect(picked.api.update).toHaveBeenCalledTimes(1);

        const placing = mount('stamp');

        fireEvent.keyDown(window, { code: 'KeyR', key: 'r' });
        expect(placing.api.rotateGhost).toHaveBeenCalledWith(1);
        expect(placing.api.update).not.toHaveBeenCalled();
    });

    it('the frame of the selected stamp has a rotate and a scale handle', () => {
        const { api, grab } = mount('stamp-select');

        const rotate = grab('[data-art-stamp-rotate]');

        fireEvent.pointerDown(rotate, { pointerId: 1 });
        expect(rotate.setPointerCapture).toHaveBeenCalledWith(1);
        fireEvent.pointerMove(rotate, {
            pointerId: 1,
            clientX: 250,
            clientY: 150,
        });
        expect(api.update).toHaveBeenLastCalledWith(
            's1',
            { rot: 90 },
            'stamp-rot:s1:0'
        );
        fireEvent.pointerUp(rotate, { pointerId: 1 });
        expect(rotate.releasePointerCapture).toHaveBeenCalledWith(1);

        const scale = grab('[data-art-stamp-scale]');

        fireEvent.pointerMove(scale, {
            pointerId: 1,
            clientX: 200,
            clientY: 150,
        });
        fireEvent.pointerMove(scale, {
            pointerId: 1,
            clientX: 250,
            clientY: 150,
        });
        expect(api.update).toHaveBeenLastCalledWith(
            's1',
            { scale: 2 },
            'stamp-scale:s1:1'
        );
    });

    it('placing shows the ghost under the pointer and places on click, but not after a drag', () => {
        const dragged = vi.fn(() => true);

        const { api, container, find } = mount(
            'stamp',
            { asset: 'altar', ghost: { rot: 30, flip: true }, selectedId: null },
            dragged
        );

        const surface = find('[data-art-stamps-surface]');

        expect(container.querySelector('[data-art-stamp-ghost]')).toBeNull();
        fireEvent.pointerMove(surface, { clientX: 250, clientY: 350 });
        expect(
            find('[data-art-stamp-ghost]').getAttribute('transform')
        ).toBe('translate(250 350) rotate(30) scale(-1 1)');
        expect(container.querySelector('[data-art-stamp-selection]')).toBeNull();

        fireEvent.click(surface, { clientX: 250, clientY: 350 });
        expect(api.place).not.toHaveBeenCalled();

        dragged.mockReturnValue(false);
        fireEvent.click(surface, { clientX: 250, clientY: 350 });
        expect(api.place).toHaveBeenCalledWith({ x: 250, y: 350 });
    });
});
