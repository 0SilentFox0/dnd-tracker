// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { EditorBuildMap } from '../EditorBuildMap';

vi.mock('@/components/world/map/WorldMapView', () => ({
    WorldMapView: ({ slots }: { slots: { overlay: ReactNode } }) => (
        <div>{slots.overlay}</div>
    ),
}));
vi.mock('@/components/world/editor/WorldToolbar', () => ({
    WorldToolHint: () => null,
}));
vi.mock('@/components/world/travel/TargetMark', () => ({
    TargetMark: ({ point }: { point: { x: number; y: number } }) => (
        <i data-testid="mark" data-x={point.x} data-y={point.y} />
    ),
}));
vi.mock('@/components/world/marker-icons', () => ({
    CompassRose: ({ className }: { className: string }) => (
        <b data-testid="rose" className={className} />
    ),
}));

function setup(tool: string, entryX: number) {
    const page = {
        editor: {
            tools: {
                drawing: { tool, draft: [] },
                moveTarget: { point: undefined },
                snap: false,
                mode: { value: 'build' },
            },
            layers: {
                items: [],
                visibility: { hidden: [] },
                imageEdit: {},
                onRectChange: vi.fn(),
            },
            enemy: {},
            selected: {},
            handlers: {},
            view: { fullscreen: {}, focus: undefined },
        },
        trail: { trails: [], sessions: [], visible: false },
        heroSelection: {},
        travel: {},
        isDesktop: true,
    };

    const d = {
        map: { id: 'm', entryX, entryY: 0.5 },
        heroes: [],
        enemies: [],
    };

    return render(
        <EditorBuildMap page={page as never} d={d as never} card={undefined} />
    );
}

describe('EditorBuildMap overlay', () => {
    it('anchors the rose to the viewport lower-left, outside the map overlay', () => {
        for (const x of [0.1, 0.5]) {
            const { getByTestId, unmount } = setup('select', x);

            const rose = getByTestId('rose');

            expect(rose.className).toContain('left-3');
            expect(rose.className).toContain('bottom-3');
            expect(rose.parentElement?.children).toHaveLength(2);
            unmount();
        }
    });

    it('shows the entry mark only with the entry tool', () => {
        const off = setup('select', 0.3);

        expect(off.queryByTestId('mark')).toBeNull();
        off.unmount();

        const on = setup('entry', 0.3);

        expect(on.getByTestId('mark').dataset.x).toBe('0.3');
    });
});
