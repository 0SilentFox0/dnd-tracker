import { available, symbolFor } from './symbols';

import type { NatureBrush } from '@/lib/constants/terrain/world-channels';
import type { StampLook, TerrainStyle } from '@/types/maps/terrain';

export interface ObjectKind {
    t: string;
    v: number;
}

/** What a click places: a painted area (`brush`, nature types only), any kind of the type, or one picture. */
export type ObjectPick = 'brush' | 'random' | ObjectKind;

export interface ObjectChoice {
    type: string;
    pick: ObjectPick;
}

export interface ObjectType {
    id: string;
    brush?: NatureBrush;
    stamps: string[];
}

interface TypeDef {
    id: string;
    brush?: NatureBrush;
    /** Schematic ids; the painted look swaps in the atlas twin when there is one. */
    stamps: readonly string[];
    painted?: readonly string[];
}

const LAND_TYPES: readonly TypeDef[] = [
    {
        id: 'forest',
        brush: 'forest',
        stamps: ['tree', 'pine', 'pine-snow', 'palm', 'tree-dead'],
        painted: ['wm-forest-clump', 'wm-forest-clump-conifer'],
    },
    { id: 'mount', brush: 'mount', stamps: ['mountain', 'mountain-snow', 'mountain-range'], painted: ['wm-mountain-desert'] },
    { id: 'hills', brush: 'hills', stamps: ['hill'] },
    { id: 'volcano', stamps: ['volcano'] },
    { id: 'castle', stamps: ['castle'], painted: ['wm-castle-dwarf', 'wm-castle-elf', 'wm-castle-necro', 'wm-palace-east'] },
    { id: 'city', stamps: ['city'] },
    { id: 'town', stamps: ['town'] },
    { id: 'village', stamps: ['village'] },
    { id: 'port', stamps: [], painted: ['wm-port'] },
    { id: 'camp', stamps: [], painted: ['wm-camp-orc'] },
    { id: 'temple', stamps: [], painted: ['wm-temple'] },
    { id: 'tower', stamps: ['tower'] },
    { id: 'ruins', stamps: ['ruins'] },
];

const SEA_TYPES: readonly TypeDef[] = [
    { id: 'ship', stamps: ['ship'] },
    { id: 'sea-monster', stamps: ['sea-monster'] },
    { id: 'sea-rocks', stamps: ['sea-rocks'] },
    { id: 'lighthouse', stamps: ['lighthouse'] },
];

const resolve = (defs: readonly TypeDef[], style: TerrainStyle, look: StampLook): ObjectType[] =>
    defs.flatMap(({ id, brush, stamps, painted = [] }) => {
        const ids = [...stamps.map((s) => symbolFor(style, s, look)), ...(look === 'painted' ? painted : [])];

        const found = available(style, ids);

        return found.length > 0 ? [{ id, brush, stamps: found }] : [];
    });

export const landObjectTypes = (style: TerrainStyle, look: StampLook = 'painted') => resolve(LAND_TYPES, style, look);

export const seaObjectTypes = (style: TerrainStyle) => resolve(SEA_TYPES, style, 'painted');

/** The chosen type and pick as this style can draw them: a picture the style lacks falls back to a random one. */
export function resolveChoice(types: readonly ObjectType[], choice: ObjectChoice): { type: ObjectType; pick: ObjectPick } | null {
    const type = types.find((x) => x.id === choice.type) ?? types[0];

    if (!type) return null;

    const { pick } = choice;

    if (pick === 'brush') return { type, pick: type.brush ? 'brush' : 'random' };

    if (pick !== 'random' && !type.stamps.includes(pick.t)) return { type, pick: 'random' };

    return { type, pick };
}

export const defaultPick = (type: ObjectType): ObjectPick => (type.brush ? 'brush' : 'random');
