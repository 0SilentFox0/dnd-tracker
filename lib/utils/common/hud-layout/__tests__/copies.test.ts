import { describe, expect, it } from 'vitest';

import { HUD_DEFAULT_BLOCKS } from '@/lib/constants/battle/hud';
import { battleHud } from '@/lib/utils/battle/hud-layout';
import {
    createHudLayout,
    HUD_COLS,
    HUD_ROWS,
    type HudBlockSpec,
    type HudZone,
    withCopies,
} from '@/lib/utils/common/hud-layout';
import { rectsOverlap } from '@/lib/utils/common/hud-layout/rect';
import type { HudBlockKey, HudBlocks } from '@/types/battle/interface';

const BOX = { w: 1440, h: 800 };

const base: HudBlocks = {
    ...HUD_DEFAULT_BLOCKS,
    dm: null,
    palette: null,
    party: { z: 'li', w: 5, h: 8, s: { frame: 'thin' } },
};

const smallHud = (zones: HudZone[]) => {
    const note: HudBlockSpec = {
        zones,
        min: { w: 2, h: 2 },
        max: { w: HUD_COLS, h: HUD_ROWS },
        default: { z: 'tl', w: 4, h: 4 },
        px: { row: { w: 10, h: 10 } },
        audience: 'all',
        copy: true,
    };

    return createHudLayout<'note' | 'wall'>({
        blocks: { note, wall: { ...note, zones: ['br'], copy: undefined } },
        priority: ['note', 'wall'],
    });
};

const duplicated = () => {
    const next = battleHud.duplicateBlock(base, 'party');

    if (!next) throw new Error('no copy');

    return next;
};

describe('duplicateBlock', () => {
    it('gives the copy to the DM, with the style of the original', () => {
        const copy = duplicated()['party~2'];

        expect(copy).toMatchObject({ see: 'dm', s: { frame: 'thin' } });
        expect(battleHud.layoutIssues(duplicated())).toEqual([]);
    });

    it('takes the first free zone, at the default size, then the smallest', () => {
        const hud = smallHud(['tl', 'br']);

        const blocks = { note: { z: 'tl', w: 4, h: 4 } } as const;

        expect(hud.duplicateBlock(blocks, 'note')?.['note~2']).toMatchObject({
            z: 'br',
            w: 4,
            h: 4,
        });

        // the wall leaves three rows at the bottom: too low for the default size
        const walled = {
            ...blocks,
            wall: { z: 'tl', w: HUD_COLS, h: HUD_ROWS - 3 },
        } as const;

        expect(hud.duplicateBlock(walled, 'note')?.['note~2']).toMatchObject({
            z: 'br',
            w: 2,
            h: 2,
        });
    });

    it.each([
        ['a block that cannot be copied', 'hero'],
        ['a switched-off original', 'log'],
    ] as const)('refuses %s', (_, id) => {
        expect(battleHud.duplicateBlock(base, id)).toBeNull();
    });

    it('refuses a second copy', () => {
        expect(battleHud.duplicateBlock(duplicated(), 'party')).toBeNull();
    });

    it('refuses when there is no room', () => {
        const hud = smallHud(['tl']);

        expect(
            hud.duplicateBlock({ note: { z: 'tl', w: 4, h: 4 } }, 'note')
        ).toBeNull();
    });
});

describe('a copy switched off', () => {
    it('leaves no key, and the original is for everyone again', () => {
        const blocks = battleHud.seeBlock(duplicated(), 'party', 'player');

        const next = blocks && battleHud.toggleBlock(blocks, 'party~2', false);

        expect(next).not.toBeNull();
        expect(next).not.toHaveProperty('party~2');
        expect(next?.party).not.toHaveProperty('see');
    });

    it('does not come back through the switch', () => {
        expect(battleHud.toggleBlock(base, 'party~2', true)).toBeNull();
    });
});

describe('audiences', () => {
    const at = { z: 'li', w: 5, h: 8 } as const;

    const shared: HudBlocks = {
        party: { ...at, see: 'player' },
        'party~2': { ...at, see: 'dm' },
    };

    it('lets a DM block and a player block share a place', () => {
        expect(battleHud.overlapsOf(shared)).toEqual([]);
    });

    it('does not let a block for everyone share it', () => {
        expect(
            battleHud.overlapsOf({ ...shared, party: at })
        ).not.toEqual([]);
    });

    it('shows each viewer their own', () => {
        const dm = battleHud.resolveHud(shared, 'dm', BOX);

        const player = battleHud.resolveHud(shared, 'player', BOX);

        expect(dm?.placed['party~2']).toBeDefined();
        expect(dm?.placed.party).toBeUndefined();
        expect(player?.placed.party).toBeDefined();
        expect(player?.placed['party~2']).toBeUndefined();
    });

    it('folds the copy before the original', () => {
        const hud = battleHud.resolveHud(
            { party: at, 'party~2': at },
            'dm',
            BOX
        );

        expect(hud?.placed.party).toBeDefined();
        expect(hud?.folded).toContain('party~2');
    });

    it('the registry without copies is the same object', () => {
        expect(withCopies(battleHud.registry, base)).toBe(battleHud.registry);
    });
});

describe('random layouts with copies', () => {
    let seed = 7;

    const pick = <T>(list: readonly T[]) => {
        seed = (seed * 48271) % 2147483647;

        return list[seed % list.length];
    };

    const ids = [...battleHud.registry.priority];

    const keys: HudBlockKey[] = [
        ...ids,
        'initiative~2',
        'timer~2',
        'party~2',
        'log~2',
    ];

    const step = (blocks: HudBlocks): HudBlocks => {
        const key = pick(keys);

        const spec = battleHud.registry.blocks[pick(ids)];

        switch (pick([0, 1, 2, 3, 4])) {
            case 0:
                return battleHud.toggleBlock(blocks, key, pick([true, false])) ?? blocks;
            case 1:
                return (
                    battleHud.duplicateBlock(
                        blocks,
                        pick(['initiative', 'timer', 'party', 'log'] as const)
                    ) ?? blocks
                );
            case 2:
                return (
                    battleHud.planMove(blocks, key, pick(spec.zones))?.blocks ??
                    blocks
                );
            case 3:
                return battleHud.resizeBlock(blocks, key, pick([spec.min, spec.max]));
            default:
                return (
                    battleHud.seeBlock(
                        blocks,
                        key,
                        pick(['all', 'dm', 'player'] as const)
                    ) ?? blocks
                );
        }
    };

    it('never cover each other on either screen', () => {
        let blocks: HudBlocks = HUD_DEFAULT_BLOCKS;

        for (let i = 0; i < 600; i += 1) {
            blocks = step(blocks);

            expect(battleHud.overlapsOf(blocks)).toEqual([]);

            for (const viewer of ['dm', 'player'] as const) {
                const cells = Object.values(
                    battleHud.resolveHud(blocks, viewer, BOX)?.placed ?? {}
                ).map((p) => p.cells);

                cells.forEach((a, n) =>
                    cells
                        .slice(n + 1)
                        .forEach((b) => expect(rectsOverlap(a, b)).toBe(false))
                );
            }
        }
    });
});
