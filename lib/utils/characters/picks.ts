import { isRecord } from '@/lib/utils/common/records/is-record';
import type { CharacterFeat, Picks } from '@/types/characters/picks';

const isPick = (v: unknown): v is Record<string, unknown> & { id: string } =>
    isRecord(v) && typeof v.id === 'string' && v.id !== '';

function picksAt(raw: unknown, depth: number): Picks {
    if (!isRecord(raw)) return {};

    return Object.fromEntries(
        Object.entries(raw).flatMap(([key, list]) =>
            Array.isArray(list)
                ? [
                      [
                          key,
                          list.filter(isPick).map((p) =>
                              depth > 0 && isRecord(p.picks)
                                  ? {
                                        id: p.id,
                                        picks: picksAt(p.picks, depth - 1),
                                    }
                                  : { id: p.id }
                          ),
                      ],
                  ]
                : []
        )
    );
}

export const readPicks = (raw: unknown): Picks => picksAt(raw, 1);

export const hasPicks = (picks: Picks | undefined): boolean =>
    !!picks && Object.values(picks).some((list) => list.length > 0);

export function backgroundFields(row: {
    backgroundId?: unknown;
    backgroundChoices?: unknown;
    backgroundFeatPicks?: unknown;
}): {
    backgroundId?: string | null;
    backgroundChoices?: Picks;
    backgroundFeatPicks?: Picks;
} {
    if (row.backgroundId === undefined) return {};

    return {
        backgroundId:
            typeof row.backgroundId === 'string' ? row.backgroundId : null,
        backgroundChoices: readPicks(row.backgroundChoices),
        backgroundFeatPicks: readPicks(row.backgroundFeatPicks),
    };
}

export function readCharacterFeats(raw: unknown): CharacterFeat[] {
    if (!Array.isArray(raw)) return [];

    return raw.flatMap((f) => {
        if (
            !isPick(f) ||
            !isRecord(f) ||
            (f.source !== 'origin' && f.source !== 'dm')
        )
            return [];

        return [
            {
                id: f.id,
                source: f.source,
                ...(isRecord(f.picks) && { picks: picksAt(f.picks, 0) }),
            },
        ];
    });
}
