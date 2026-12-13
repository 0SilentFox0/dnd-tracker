import type { CareerData } from './types';

export interface CareerCatalogStats {
    careers: number;
    tiers: number;
    classes: number;
}

export function careerCatalogStats(careers: CareerData[]): CareerCatalogStats {
    const classes = new Set<string>();

    let tiers = 0;

    for (const career of careers) {
        if (career.class) classes.add(career.class);

        tiers += career.tiers.length;
    }

    return { careers: careers.length, tiers, classes: classes.size };
}
