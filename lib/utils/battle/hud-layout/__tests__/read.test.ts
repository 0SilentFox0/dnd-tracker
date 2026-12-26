import { describe, expect, it, vi } from 'vitest';

import { HUD_DEFAULT_BLOCKS } from '@/lib/constants/battle/hud';
import { overlapsOf } from '@/lib/utils/battle/hud-layout';
import { readUiLayout } from '@/lib/utils/battle/hud-layout/read';
import { logger } from '@/lib/utils/common/logger';

const blocksOf = (blocks: unknown) =>
    readUiLayout({ v: 1, battle: { blocks } })?.battle?.blocks;

describe('readUiLayout', () => {
    it('keeps the screen of today for no layout, junk or an unknown version', () => {
        const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});

        expect(readUiLayout(null)).toBeNull();
        expect(readUiLayout(undefined)).toBeNull();
        expect(warn).not.toHaveBeenCalled();

        expect(readUiLayout('x')).toBeNull();
        expect(readUiLayout([1])).toBeNull();
        expect(readUiLayout({ v: 2 })).toBeNull();
        expect(warn).toHaveBeenCalledTimes(3);

        warn.mockRestore();
    });

    it('has no blocks when only the action order is stored', () => {
        expect(
            readUiLayout({ v: 1, battle: { actions: ['magic', 7] } })
        ).toEqual({ v: 1, battle: { actions: ['magic'] } });
        expect(readUiLayout({ v: 1, battle: { blocks: 3 } })).toEqual({
            v: 1,
        });
    });

    it('skips an unknown block', () => {
        expect(blocksOf({ radar: { z: 'tl', w: 1, h: 1 } })).toEqual(
            HUD_DEFAULT_BLOCKS
        );
    });

    it('repairs a wrong zone or size', () => {
        const blocks = blocksOf({
            initiative: { z: 'br', w: 99, h: 0 },
            log: 'broken',
        });

        expect(blocks?.initiative).toEqual({ z: 'tc', w: 20, h: 2 });
        expect(blocks?.log).toEqual({ z: 'ri', w: 6, h: 8 });
    });

    it('switches off the less important block of an overlap', () => {
        const blocks = blocksOf({
            dm: { z: 'r1', w: 7, h: 12 },
            log: { z: 'r1', w: 6, h: 8 },
        });

        expect(blocks?.dm).toEqual({ z: 'r1', w: 7, h: 12 });
        expect(blocks?.log).toBeNull();
    });

    it('puts a block the save does not know at its default place, or off when taken', () => {
        expect(blocksOf({})?.call).toEqual({ z: 'l3', w: 2, h: 2 });
        expect(blocksOf({ hero: { z: 'l3', w: 4, h: 4 } })?.call).toBeNull();
    });

    it('keeps required blocks on and apart', () => {
        const blocks = blocksOf({
            dock: null,
            topbar: { z: 'tl', w: 7, h: 2 },
            menu: { z: 'tl', w: 4, h: 1 },
        });

        expect(blocks?.dock).toEqual(HUD_DEFAULT_BLOCKS.dock);
        expect(blocks?.menu?.z).toBe('tr');
        expect(overlapsOf(blocks ?? {})).toEqual([]);
    });

    it('reads each screen on its own', () => {
        const read = readUiLayout({
            v: 1,
            battle: { actions: ['magic'] },
            world: { blocks: {} },
        });

        expect(read?.battle).toEqual({ actions: ['magic'] });
        expect(read?.world?.blocks?.crumbs).toBeTruthy();
        expect(
            readUiLayout({ v: 1, battle: { actions: ['magic'] }, world: 5 })
        ).toEqual({ v: 1, battle: { actions: ['magic'] } });
    });
});
