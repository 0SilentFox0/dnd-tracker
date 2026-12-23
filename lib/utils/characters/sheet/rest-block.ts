import { restUses } from '@/lib/utils/abilities/engine/core/usage';
import { arcaneRecoveryOffer } from '@/lib/utils/characters/resources/arcane-recovery';
import { hitDicePool } from '@/lib/utils/characters/resources/hit-dice';
import { readResources } from '@/lib/utils/characters/resources/schema';
import { levelUpAvailable } from '@/lib/utils/characters/xp';
import { isConsumablePool } from '@/lib/utils/items/pools';
import type { Ruleset } from '@/lib/utils/rules';
import { rerollTokenOn, storedInspiration } from '@/lib/utils/rules/reroll-token-on';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import type { BattleParticipant } from '@/types/battle';
import type { SheetRest } from '@/types/characters';
import type { ResolvedClassEntry } from '@/types/classes';

export function buildRestBlock(input: {
    participant: BattleParticipant;
    character: {
        level: number;
        resources?: unknown;
        inspiration?: boolean;
        characteristics?: unknown;
        experience?: number;
    };
    classes?: ResolvedClassEntry[];
    rules?: Ruleset;
    maxLevel: number;
}): SheetRest | null {
    const { participant: p, character: c, rules } = input;

    if (!rules) return null;

    const ooc = rules.outOfCombat;

    const inspiration = rerollTokenOn(rules);

    if (!ooc.persistResources && !ooc.xp && !inspiration) return null;

    const { progression } = ruleSystemOf(rules);

    const persist = ooc.persistResources;

    const r = persist ? readResources(c.resources) : {};

    const experience = c.experience ?? 0;

    const offer = persist ? arcaneRecoveryOffer(p, r) : null;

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
        exhaustion: r.exhaustion ?? 0,
        shortRestOpen: !!r.shortRestOpen,
        hitDice: persist
            ? hitDicePool(input.classes ?? []).map((e) => ({
                  classId: e.classId,
                  name: e.name,
                  die: e.die,
                  total: e.level,
                  spent: Math.min(e.level, r.hitDiceSpent?.[e.classId] ?? 0),
              }))
            : [],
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
                      .filter(([key]) => !isConsumablePool(key))
                      .map(([key, pool]) => ({
                          key,
                          name: pool.label,
                          uses: pool.max,
                          used: p.battleData.abilityUsage?.[key]?.battle ?? 0,
                          rest: pool.rest,
                      })),
              ]
            : [],
        arcaneRecovery: offer && {
            budget: offer.budget,
            maxSlotLevel: offer.maxSlotLevel,
            used: offer.used,
            slots: offer.slots,
        },
        inspiration: inspiration ? storedInspiration(rules, c) : null,
        xp: ooc.xp
            ? {
                  value: experience,
                  next: progression.xpFor(c.level + 1),
                  levelUp: levelUpAvailable(
                      progression,
                      { level: c.level, experience },
                      input.maxLevel
                  ),
              }
            : null,
    };
}
