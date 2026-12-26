import type { RoofKind, SettlementKind, StampLook, TerrainScene } from '@/types/maps/terrain';

export const ROOFS: readonly RoofKind[] = ['terracotta', 'slate', 'shingle', 'thatch', 'lead', 'moss', 'stone'];

export const ROOF_FALLBACK: Record<RoofKind, string> = {
    terracotta: '#a8553a',
    slate: '#59616b',
    shingle: '#7a5a3c',
    thatch: '#b79a52',
    lead: '#5d8a86',
    moss: '#6c8650',
    stone: '#9a968a',
};

export const ROOFSETS: Record<'village' | 'town' | 'city', RoofKind[]> = {
    village: ['thatch', 'thatch', 'thatch', 'shingle', 'shingle', 'terracotta', 'moss'],
    town: ['terracotta', 'terracotta', 'terracotta', 'slate', 'shingle', 'moss', 'thatch'],
    city: ['terracotta', 'terracotta', 'slate', 'slate', 'slate', 'shingle', 'moss'],
};

export const SETTLEMENT_SIZES = { small: 1000, medium: 1400, large: 2000 } as const;

export type SettlementSizeId = keyof typeof SETTLEMENT_SIZES;

export const DEFAULT_SETTLEMENT_SIZE: Record<SettlementKind, SettlementSizeId> = {
    hamlet: 'small',
    village: 'medium',
    town: 'medium',
    city: 'large',
    capital: 'large',
};

export const DEFAULT_NEW_LOCATION_ASPECT = { w: 7, h: 5 };

export const SETTLEMENT_TEXTURES = {
    savanna: 'savanna-grass-1',
    jungle: 'jungle-floor-2',
    sea: 'sea-floor-1',
} as const;

export const protoType = (k: SettlementKind): 'village' | 'town' | 'city' =>
    k === 'hamlet' ? 'village' : k === 'capital' ? 'city' : k;

/** Texture name (the key the pass looks up) → file, for everything a settlement scene loads. */
export const SETTLEMENT_TEXTURE_FILES: Readonly<Record<string, string>> = {
    [SETTLEMENT_TEXTURES.savanna]: `/assets/textures/${SETTLEMENT_TEXTURES.savanna}.webp`,
    [SETTLEMENT_TEXTURES.jungle]: `/assets/textures/${SETTLEMENT_TEXTURES.jungle}.webp`,
    [SETTLEMENT_TEXTURES.sea]: `/assets/textures/${SETTLEMENT_TEXTURES.sea}.webp`,
    ...Object.fromEntries(ROOFS.map((k) => [`roof-${k}`, `/assets/terrain/textures/roof-${k}.webp`])),
};

export const SETTLEMENT_ANIM_FORMAT = { color: 150, ink: 50 } as const;

// Anim-mask alpha = format + index of the settlement's long edge in su, so the player layer knows the scale of the water noise.
export const SETTLEMENT_ANIM_LONG = [1400, 1000, 2000] as const;

export function settlementLongCode(long: number): number {
    let best = 0;

    SETTLEMENT_ANIM_LONG.forEach((v, i) => {
        if (Math.abs(v - long) < Math.abs(SETTLEMENT_ANIM_LONG[best] - long)) best = i;
    });

    return best;
}

export const OBLIQUE_LIFT = 0.7;

export const HT_SU = 14;

export const WALL_SEGMENT_SU = 40;

/** Look of new settlements; scenes saved without `stampLook` stay schematic (owner question 7). */
export const DEFAULT_SETTLEMENT_LOOK: StampLook = 'painted';

export const settlementLookOf = (scene: Pick<TerrainScene, 'stampLook'>): StampLook => scene.stampLook ?? 'schematic';

/** The painted look applies to the colour style only; ink always draws the schematic. */
export const renderLookOf = (scene: Pick<TerrainScene, 'stampLook' | 'style'>): StampLook => (scene.style === 'ink' ? 'schematic' : settlementLookOf(scene));
