import { CHAR_STATS } from './char-stat-keys';
import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
    type Characteristics,
    type TalentStats,
} from './keys';

import { isRecord } from '@/lib/utils/common/is-record';

export type TalentFeats = ReadonlyMap<string, { abilities?: unknown }>;

const KEY_OF_STAT = new Map<string, CharacteristicKey>(
    CHARACTERISTIC_KEYS.map((k) => [CHAR_STATS[k], k])
);

const isTimed = (e: Record<string, unknown>) =>
    e.percent !== undefined ||
    e.atLeast !== undefined ||
    e.until !== undefined ||
    e.duration !== undefined;

function flatMods(abilities: unknown): [CharacteristicKey, number][] {
    if (!Array.isArray(abilities)) return [];

    return abilities.flatMap((a): [CharacteristicKey, number][] =>
        isRecord(a) &&
        isRecord(a.trigger) &&
        a.trigger.event === 'passive' &&
        Array.isArray(a.effects)
            ? a.effects.flatMap((e): [CharacteristicKey, number][] => {
                  const key =
                      isRecord(e) && e.kind === 'modifyStat'
                          ? KEY_OF_STAT.get(String(e.stat))
                          : undefined;

                  return isRecord(e) &&
                      key &&
                      typeof e.flat === 'number' &&
                      !isTimed(e)
                      ? [[key, e.flat]]
                      : [];
              })
            : []
    );
}

/** Passive `modifyStat wfrpX flat` of the bought talents, once per rank */
export function talentStatsOf(
    talents: Characteristics['talents'],
    feats: TalentFeats
): TalentStats | undefined {
    const charMods: Partial<Record<CharacteristicKey, number>> = {};

    for (const [id, rank] of Object.entries(talents))
        for (const [key, flat] of flatMods(feats.get(id)?.abilities))
            charMods[key] = (charMods[key] ?? 0) + flat * rank;

    for (const k of CHARACTERISTIC_KEYS) if (!charMods[k]) delete charMods[k];

    return Object.keys(charMods).length ? { charMods } : undefined;
}

/** Every writer of `talents` runs the result through this so the cache never goes stale */
export function withTalentStats(
    c: Characteristics,
    feats: TalentFeats
): Characteristics {
    const { talentStats: _old, ...rest } = c;

    const talentStats = talentStatsOf(c.talents, feats);

    return talentStats ? { ...rest, talentStats } : rest;
}
