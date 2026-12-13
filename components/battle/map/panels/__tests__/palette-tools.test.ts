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
        weatherTool: null,
        lightTool: null,
        lookTool: null,
        ...over,
    }) as unknown as BattleMapScene;

const look = (tool: 'paint' | 'light' | 'none', active = true) =>
    ({ tool, active }) as never;

describe('activeItemOf', () => {
    it('is null for an idle scene', () => {
        expect(activeItemOf(scene({}))).toBeNull();
    });

    it('reports weather and ambient light as their own items', () => {
        expect(
            activeItemOf(scene({ weatherTool: { active: true } as never }))
        ).toBe('weather');
        expect(
            activeItemOf(scene({ lightTool: { active: true } as never }))
        ).toBe('light');
    });

    it('maps the look tool kinds to the look items', () => {
        expect(activeItemOf(scene({ lookTool: look('paint') }))).toBe(
            'lookPaint'
        );
        expect(activeItemOf(scene({ lookTool: look('light') }))).toBe(
            'lookLamps'
        );
    });

    it('ignores an idle look tool', () => {
        expect(
            activeItemOf(scene({ lookTool: look('none', false) }))
        ).toBeNull();
    });
});
