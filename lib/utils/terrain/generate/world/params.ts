import { mulberry32, pick } from '@/lib/utils/common/rng';

export type ReliefType = 'continent' | 'islands' | 'pangea' | 'rift';

export interface WorldParams {
    landFraction: number;
    continents: number;
    relief: ReliefType;
    octaves: number;
    persistence: number;
    equator: number;
    rivers: number;
    volcanoes: boolean;
    glaciers: boolean;
    windDir: 1 | -1;
    forestDensity: number;
    mountainDensity: number;
    clouds: boolean;
    settlements: boolean;
}

export function randomWorldParams(seed: number): WorldParams {
    const rnd = mulberry32(seed ^ 0x9e3779b9);

    const between = (a: number, b: number) => a + rnd() * (b - a);

    return {
        landFraction: between(0.25, 0.7),
        continents: 1 + Math.floor(rnd() * 6),
        relief: pick(rnd, ['continent', 'islands', 'pangea', 'rift'] as const),
        octaves: 3 + Math.floor(rnd() * 5),
        persistence: between(0.4, 0.65),
        equator: between(0.25, 0.75),
        rivers: 3 + Math.floor(rnd() * 28),
        volcanoes: rnd() < 0.4,
        glaciers: rnd() < 0.6,
        windDir: rnd() < 0.5 ? 1 : -1,
        forestDensity: between(0.3, 1),
        mountainDensity: between(0.3, 1),
        clouds: true,
        settlements: true,
    };
}
