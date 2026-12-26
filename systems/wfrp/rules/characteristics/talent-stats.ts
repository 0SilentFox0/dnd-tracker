import { CHAR_STATS } from './char-stat-keys';
import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
    type Characteristics,
    type TalentStats,
} from './keys';

import { isRecord } from '@/lib/utils/common/records/is-record';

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
        !a.condition &&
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

const fortuneBonus = (abilities: unknown): number =>
    Array.isArray(abilities)
        ? abilities.reduce(
              (n: number, a) =>
                  n +
                  (isRecord(a) &&
                  isRecord(a.trigger) &&
                  a.trigger.event === 'passive' &&
                  !a.condition &&
                  Array.isArray(a.effects)
                      ? a.effects.reduce(
                            (m: number, e) =>
                                m +
                                (isRecord(e) &&
                                e.kind === 'wfrpFortuneMax' &&
                                typeof e.add === 'number'
                                    ? e.add
                                    : 0),
                            0
                        )
                      : 0),
              0
          )
        : 0;

/** Passive `modifyStat wfrpX flat` and `wfrpFortuneMax` of the bought talents, once per rank */
export function talentStatsOf(
    talents: Characteristics['talents'],
    feats: TalentFeats
): TalentStats | undefined {
    const charMods: Partial<Record<CharacteristicKey, number>> = {};

    let fortune = 0;

    for (const [id, rank] of Object.entries(talents)) {
        const abilities = feats.get(id)?.abilities;

        for (const [key, flat] of flatMods(abilities))
            charMods[key] = (charMods[key] ?? 0) + flat * rank;

        fortune += fortuneBonus(abilities) * rank;
    }

    for (const k of CHARACTERISTIC_KEYS) if (!charMods[k]) delete charMods[k];

    const hasMods = Object.keys(charMods).length > 0;

    return hasMods || fortune
        ? { ...(hasMods && { charMods }), ...(fortune && { fortune }) }
        : undefined;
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
