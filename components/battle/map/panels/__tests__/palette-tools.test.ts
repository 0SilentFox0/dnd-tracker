import { describe, expect, it } from 'vitest';

import { activeItemOf } from '../palette-tools';

import type { BattleMapScene } from '@/lib/hooks/battle';

const scene = (over: Partial<BattleMapScene>) =>
    ({
        placement: null,
        terrainTool: null,
        fogTool: null,
        backgroundTool: null,
        motionTool: null,
        modeTools: null,
        lookTool: null,
        ...over,
    }) as unknown as BattleMapScene;

describe('activeItemOf', () => {
    it('reports the atmosphere light tool while the look tool is active', () => {
        expect(
            activeItemOf(scene({ lookTool: { active: true } as never }))
        ).toBe('light');
    });

    it('ignores an idle look tool', () => {
        expect(
            activeItemOf(scene({ lookTool: { active: false } as never }))
        ).toBeNull();
    });
});
