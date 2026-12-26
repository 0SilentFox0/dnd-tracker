import type { HeroFeature } from '@/types/characters/quiz';

interface Named {
    name?: string;
    description?: string | null;
}

export interface FeatureSources {
    /** the races list carries no abilities (egress), only the passive one */
    race?: { passiveAbility?: Named | null; abilities?: Named[] | null };
    cls?: { features: { level: number; abilities?: Named[] | null }[] };
    feat?: Named | null;
}

const listOf = (
    source: HeroFeature['source'],
    items: readonly Named[] = []
): HeroFeature[] =>
    items.flatMap((a, i) =>
        a.name
            ? [
                  {
                      id: `${source}-${i}`,
                      title: a.name,
                      text: (a.description ?? '').replaceAll('**', ''),
                      source,
                  },
              ]
            : []
    );

/** Takes from the lists in turn, so a short card still shows something from each */
export const alternate = <T>(lists: T[][]): T[] =>
    Array.from(
        { length: Math.max(0, ...lists.map((l) => l.length)) },
        (_, i) => lists.flatMap((l) => l.slice(i, i + 1))
    ).flat();

export function heroFeatures({
    race,
    cls,
    feat,
}: FeatureSources): HeroFeature[] {
    return alternate([
        listOf(
            'class',
            cls?.features
                .filter((f) => f.level === 1)
                .flatMap((f) => f.abilities ?? [])
        ),
        listOf('race', [
            ...(race?.passiveAbility ? [race.passiveAbility] : []),
            ...(race?.abilities ?? []),
        ]),
        listOf('background', feat ? [feat] : []),
    ]);
}
