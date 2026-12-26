import { createHalves } from './halves';

import type { StampCategory } from '@/lib/constants/terrain/types';
import type { SBoat, SDecor, STree } from '@/types/maps/terrain';

export const SPRITE_FOR: {
    tree: Record<STree['sp'], string>;
    decor: Partial<Record<SDecor['t'], string>>;
    boat: (b: SBoat) => string;
    stall: string;
} = {
    tree: { oak: 'st-tree-oak', birch: 'st-tree-birch', poplar: 'st-tree-poplar', pine: 'st-tree-pine', willow: 'st-tree-willow', bush: 'st-bush', fruit: 'st-tree-fruit' },
    decor: { well: 'st-well', hay: 'st-hay', wheel: 'st-watermill', windmill: 'st-windmill', grave: 'st-grave', sign: 'st-sign', barrel: 'st-barrel', forge: 'st-forge' },
    boat: (b) => (b.ship ? 'st-ship' : b.sail ? 'st-sailboat' : 'st-boat'),
    stall: 'st-stall',
};

export const SPRITE_CATEGORY_PREFIX = 'st-';

export interface SpriteAt {
    x: number;
    y: number;
    sizeSu: number;
    a?: number;
    id: number;
}

export interface SettlementSprites {
    has(cat: string): boolean;
    draw(c: CanvasRenderingContext2D, cat: string, at: SpriteAt): void;
}

type Catalog = Record<string, Pick<StampCategory, 'variants'>>;

const TAU = Math.PI * 2;

/** Sprites exist per catalog category; a category with no loaded image reports `has` false so the caller keeps the procedural painter. */
export function createSettlementSprites(images: Map<string, CanvasImageSource>, catalog: Catalog): SettlementSprites {
    const cache = new Map<string, string[]>();

    const halved = createHalves();

    const files = (cat: string) => {
        let list = cache.get(cat);

        if (!list) {
            list = (catalog[cat]?.variants ?? []).filter((f) => images.has(f));
            cache.set(cat, list);
        }

        return list;
    };

    return {
        has: (cat) => files(cat).length > 0,
        draw(c, cat, at) {
            const list = files(cat);

            if (!list.length) return;

            const img = images.get(list[at.id % list.length]) as CanvasImageSource & { width?: number; height?: number };

            const iw = Number(img.width) || 1;

            const ih = Number(img.height) || 1;

            const w = at.sizeSu;

            const h = (w * ih) / iw;

            const flip = at.a !== undefined && ((at.a % TAU) + TAU) % TAU > Math.PI / 2 && ((at.a % TAU) + TAU) % TAU < (3 * Math.PI) / 2;

            c.save();
            c.fillStyle = 'rgba(10,20,12,.28)';
            c.beginPath();
            c.ellipse(at.x, at.y, w * 0.38, w * 0.12, 0, 0, TAU);
            c.fill();
            c.translate(at.x, at.y);

            if (flip) c.scale(-1, 1);

            c.drawImage(halved(img, w, c), -w / 2, -h, w, h);
            c.restore();
        },
    };
}
