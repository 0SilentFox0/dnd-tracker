import type { RoofKind, SettlementKind } from '@/types/terrain';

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
