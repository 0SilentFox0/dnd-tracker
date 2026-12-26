import type { SettlementKind } from '@/types/maps/terrain';

export interface KindParams {
    protoType: 'village' | 'town' | 'city';
    houseCap: number;
    rearCap: number;
    branches: [number, number];
    fields: [number, number];
    farmsteads: [number, number];
    churchP: number;
    rw: number;
    rings: [number, number][];
    minAScale: number;
    gates: number;
}

const CITY_RINGS: [number, number][] = [
    [7, 0.27],
    [13, 0.54],
    [19, 0.78],
    [25, 0.97],
];

const VILLAGE: KindParams = {
    protoType: 'village',
    houseCap: 62,
    rearCap: 70,
    branches: [5, 7],
    fields: [8, 12],
    farmsteads: [2, 3],
    churchP: 1,
    rw: 58,
    rings: [],
    minAScale: 1,
    gates: 0,
};

const TOWN: KindParams = {
    ...VILLAGE,
    protoType: 'town',
    rw: 310,
    rings: [
        [6, 0.34],
        [11, 0.68],
        [15, 0.97],
    ],
    gates: 3,
};

const CITY: KindParams = { ...TOWN, protoType: 'city', rw: 400, rings: CITY_RINGS, gates: 4 };

export const KIND_PARAMS: Record<SettlementKind, KindParams> = {
    hamlet: {
        ...VILLAGE,
        houseCap: 31,
        rearCap: 35,
        branches: [3, 4],
        fields: [5, 8],
        farmsteads: [1, 2],
        churchP: 0.5,
    },
    village: VILLAGE,
    town: TOWN,
    city: CITY,
    capital: {
        ...CITY,
        rw: 460,
        rings: [...CITY_RINGS.map(([n, f]): [number, number] => [n, f * 0.9]), [31, 1]],
        minAScale: 0.85,
        gates: 5,
    },
};
