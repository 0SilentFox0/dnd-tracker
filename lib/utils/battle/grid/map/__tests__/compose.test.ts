import { describe, expect, it } from 'vitest';

import { composeMapView } from '@/lib/utils/battle/grid/map/compose';
import type { MapScene } from '@/lib/utils/battle/interaction';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleMapMark } from '@/types/battle/grid';

const marks = new Map<string, BattleMapMark | number>([['1:0', 'target']]);

const range = { x: 0, y: 0, cols: 4, rows: 4 };

const scene: MapScene = {
    participants: [],
    seen: [],
    aiming: false,
    cellClick: () => ({ kind: 'none' }) as never,
    tokenClick: () => ({ kind: 'none' }) as never,
    view: { selectedId: 'h', currentId: 'h', marks, range },
};

const compose = (
    over: Partial<Parameters<typeof composeMapView>[0]['overlay']> = {}
) =>
    composeMapView({
        rules: DEFAULT_RULES,
        scene,
        overlay: { pendingStroke: new Set<string>(), round: 2, ...over },
    });

describe('composeMapView', () => {
    it('passes the scene view through with the overlay fields', () => {
        const view = compose();

        expect(view.selectedId).toBe('h');
        expect(view.round).toBe(2);
        expect(view.marks).toBe(marks);
        expect(view.range).toBe(range);
    });

    it('includes returnId and pendingStroke only when set', () => {
        const bare = compose();

        expect(bare).not.toHaveProperty('returnId');
        expect(bare).not.toHaveProperty('pendingStroke');

        const full = compose({
            returnId: 'h',
            pendingStroke: new Set(['2,2']),
        });

        expect(full.returnId).toBe('h');
        expect(full.pendingStroke).toEqual(new Set(['2,2']));
    });
});
