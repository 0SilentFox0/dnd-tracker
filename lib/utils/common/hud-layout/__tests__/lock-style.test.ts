import { describe, expect, it } from 'vitest';

import { HUD_BLOCKS, HUD_PRESETS } from '@/lib/constants/battle/hud';
import { battleHud } from '@/lib/utils/battle/hud-layout';
import { readUiLayout } from '@/lib/utils/battle/hud-layout/read';
import type { HudBlocks } from '@/types/battle/interface';

const base: HudBlocks = HUD_PRESETS.moreMap;

const locked = battleHud.lockBlock(base, 'palette', true);

describe('a locked block', () => {
    it('is not moved, resized, switched off or reset', () => {
        expect(battleHud.planMove(locked, 'palette', 'l2')).toBeNull();
        expect(
            battleHud.resizeBlock(locked, 'palette', { w: 2, h: 8 })
        ).toBe(locked);
        expect(battleHud.toggleBlock(locked, 'palette', false)).toBeNull();
        expect(battleHud.resetBlock(locked, 'palette')).toBe(locked);
    });

    it('is not swapped with', () => {
        const dm = battleHud.lockBlock(base, 'dm', true);

        expect(battleHud.planMove(base, 'palette', 'r1')?.swap).toBe('dm');
        expect(battleHud.planMove(dm, 'palette', 'r1')).toBeNull();
    });

    it('still takes spacing and style, and unlocks', () => {
        const styled = battleHud.styleBlock(
            battleHud.spaceBlock(locked, 'palette', { m: 8, p: 4 }),
            'palette',
            { bg: 60 }
        );

        expect(styled.palette).toMatchObject({
            m: 8,
            p: 4,
            s: { bg: 60 },
            lock: true,
        });
        expect(
            battleHud.lockBlock(styled, 'palette', false).palette
        ).not.toHaveProperty('lock');
    });
});

describe('spacing and style actions', () => {
    it('clamp what they are given and drop what is default', () => {
        const spaced = battleHud.spaceBlock(base, 'palette', { m: 90, p: 99 });

        expect(spaced.palette).toMatchObject({ m: 40, p: 32 });
        expect(
            battleHud.spaceBlock(spaced, 'palette', { m: 0, p: 0 }).palette
        ).toEqual(base.palette);

        const styled = battleHud.styleBlock(base, 'palette', { scale: 130 });

        expect(
            battleHud.styleBlock(styled, 'palette', { scale: undefined })
                .palette
        ).toEqual(base.palette);
    });
});

describe('reading spacing and style', () => {
    const read = (place: object) =>
        readUiLayout({ v: 1, battle: { blocks: { log: place } } })?.battle
            ?.blocks?.log;

    it('skips a bad field and keeps the block', () => {
        const { default: at } = HUD_BLOCKS.log;

        expect(
            read({ ...at, m: 41, p: 'x', s: { bg: 30, text: 110 }, huh: 1 })
        ).toEqual({ ...at, s: { text: 110 } });
    });

    it('keeps no defaults', () => {
        const { default: at } = HUD_BLOCKS.log;

        expect(read({ ...at, m: 0, s: { scale: 100 } })).toEqual(at);
    });
});
