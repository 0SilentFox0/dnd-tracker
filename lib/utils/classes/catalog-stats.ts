import type { GameClassData } from '@/types/classes';

export interface ClassCatalogStats {
    classes: number;
    subclasses: number;
    features: number;
}

export function classCatalogStats(
    classes: GameClassData[]
): ClassCatalogStats {
    let subclasses = 0;

    let features = 0;

    for (const gameClass of classes) {
        subclasses += gameClass.subclasses.length;
        features += gameClass.features.length;

        for (const sub of gameClass.subclasses)
            features += sub.features.length;
    }

    return { classes: classes.length, subclasses, features };
}
