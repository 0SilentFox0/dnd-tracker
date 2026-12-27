import { restUses } from '@/lib/utils/abilities/engine/core/run/usage';
import { isMagicPool } from '@/lib/utils/battle/spell/pay/keys';
import { readResources } from '@/lib/utils/characters/resources/schema';
import { levelUpAvailable } from '@/lib/utils/characters/xp';
import { isConsumablePool } from '@/lib/utils/items/pools';
import type { Ruleset } from '@/lib/utils/rules';
import {
    rerollTokenOn,
    storedInspiration,
} from '@/lib/utils/rules/reroll-token-on';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import type { BattleParticipant } from '@/types/battle';
import type { HeroClassEntry } from '@/types/characters/hero-classes';
import type { SheetRest } from '@/types/characters/sheet';

export function buildRestBlock(input: {
    participant: BattleParticipant;
    character: {
        level: number;
        resources?: unknown;
        inspiration?: boolean;
        characteristics?: unknown;
        experience?: number;
    };
    classes?: HeroClassEntry[];
    rules?: Ruleset;
    maxLevel: number;
}): SheetRest | null {
    const { participant: p, character: c, rules } = input;

    if (!rules) return null;

    const ooc = rules.outOfCombat;

    const inspiration = rerollTokenOn(rules);

    if (!ooc.persistResources && !ooc.xp && !inspiration) return null;

    const { progression, sheet, rest, combat } = ruleSystemOf(rules);

    const persist = ooc.persistResources;

    const r = persist ? readResources(c.resources) : {};

    const experience = c.experience ?? 0;

    return {
        persist,
        hp: persist
            ? {
                  current: p.combatStats.currentHp,
                  max: p.combatStats.maxHp,
                  temp: p.combatStats.tempHp,
              }
            : null,
        dead: !!r.dead,
        ...sheet?.rest?.({
            participant: p,
            classes: input.classes ?? [],
            resources: r,
            persist,
        }),
        ...(!!rest.kinds?.length && { shortRestOpen: !!r.shortRestOpen }),
        charges: persist
            ? [
                  ...p.battleData.resolvedAbilities.flatMap((a) =>
                      a.limits?.perRest
                          ? [
                                {
                                    key: a.key,
                                    name: a.name,
                                    uses: restUses(a.limits) ?? 0,
                                    used:
                                        p.battleData.abilityUsage?.[a.key]
                                            ?.battle ?? 0,
                                    rest: a.limits.perRest.rest,
                                },
                            ]
                          : []
                  ),
                  ...Object.entries(p.battleData.pools ?? {})
                      .filter(
                          ([key]) =>
                              !isConsumablePool(key) && !isMagicPool(key)
                      )
                      .map(([key, pool]) => ({
                          key,
                          name: pool.label,
                          uses: pool.max,
                          used: p.battleData.abilityUsage?.[key]?.battle ?? 0,
                          rest: pool.rest,
                      })),
              ]
            : [],
        ...(combat.rerollToken && {
            inspiration: storedInspiration(rules, c),
        }),
        xp: ooc.xp
            ? {
                  value: experience,
                  next: progression.xpFor?.(c.level + 1) ?? null,
                  levelUp: levelUpAvailable(
                      progression,
                      { level: c.level, experience },
                      input.maxLevel
                  ),
              }
            : null,
    };
}
