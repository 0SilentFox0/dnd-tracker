import { compactResources, currentHp, withHp } from './hp';
import { readResources } from './schema';

import { CombatStatus } from '@/lib/constants/battle';
import { shortRegainOf } from '@/lib/utils/abilities/engine/core/run/usage';
import { isCastPool, isConsumablePool } from '@/lib/utils/items/pools';
import type { Ruleset } from '@/lib/utils/rules';
import { storedInspiration } from '@/lib/utils/rules/reroll-token-on';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type {
    PersistOutcome,
    StoredPart,
} from '@/lib/utils/rules/systems/types';
import { hasTempHp } from '@/lib/utils/rules/temp-hp';
import type { BattleParticipant } from '@/types/battle';
import type {
    CharacterResources,
    StoredCharacterState,
} from '@/types/characters/state';

export function storedCharacterState(
    character: {
        resources?: unknown;
        inspiration?: boolean | null;
        characteristics?: unknown;
    },
    rules: Ruleset
): StoredCharacterState {
    return {
        resources: rules.outOfCombat.persistResources
            ? readResources(character.resources)
            : null,
        inspiration: storedInspiration(rules, character),
    };
}

const isPersistedPool = (key: string) =>
    !isConsumablePool(key) && !isCastPool(key);

function withCharges(
    p: BattleParticipant,
    charges: CharacterResources['charges']
): BattleParticipant {
    if (!charges) return p;

    const usage = { ...p.battleData.abilityUsage };

    for (const a of p.battleData.resolvedAbilities) {
        const used = a.limits?.perRest ? (charges[a.key]?.used ?? 0) : 0;

        if (used > 0) usage[a.key] = { battle: used, round: 0, turn: 0 };
    }

    for (const [key, pool] of Object.entries(p.battleData.pools ?? {})) {
        if (!isPersistedPool(key) || pool.volatile) continue;

        const used = charges[key]?.used ?? 0;

        if (used > 0) usage[key] = { battle: used, round: 0, turn: 0 };
    }

    return { ...p, battleData: { ...p.battleData, abilityUsage: usage } };
}

function withHpState(
    p: BattleParticipant,
    r: CharacterResources,
    rules: Ruleset
): BattleParticipant {
    const stats = p.combatStats;

    if (stats.status === CombatStatus.DEAD) return p;

    if (r.dead)
        return {
            ...p,
            combatStats: {
                ...stats,
                currentHp: 0,
                tempHp: 0,
                status: CombatStatus.DEAD,
            },
        };

    const hp = currentHp(r, stats.maxHp);

    const tempHp = hasTempHp(rules) ? (r.tempHp ?? 0) : 0;

    if (hp > 0)
        return { ...p, combatStats: { ...stats, currentHp: hp, tempHp } };

    const before = { ...p, combatStats: { ...stats, currentHp: 1 } };

    const after = {
        ...p,
        combatStats: {
            ...stats,
            tempHp,
            currentHp: 0,
            status: CombatStatus.UNCONSCIOUS,
        },
    };

    return ruleSystemOf(rules).combat.onZeroHp({
        before,
        after,
        amount: 0,
        rules,
        rng: () => 0,
        participants: [after],
        manual: true,
        crit: undefined,
        round: 0,
        map: undefined,
    }).participant;
}

export function applyCharacterResources(
    p: BattleParticipant,
    state: StoredCharacterState,
    rules: Ruleset
): BattleParticipant {
    const r = state.resources;

    const system = ruleSystemOf(rules).participant;

    const run = (parts: readonly StoredPart[], from: BattleParticipant) =>
        parts.reduce(
            (acc, part) => part(acc, { stored: state, rules }),
            from
        );

    const out = r
        ? withHpState(
              withCharges(run(system?.restore ?? [], p), r.charges),
              r,
              rules
          )
        : p;

    return run(system?.fromStored ?? [], out);
}

function battleCharges(
    prev: CharacterResources['charges'],
    p: BattleParticipant
): CharacterResources['charges'] {
    const perRest = [
        ...p.battleData.resolvedAbilities.flatMap((a) =>
            a.limits?.perRest
                ? [
                      {
                          key: a.key,
                          rest: a.limits.perRest.rest,
                          regain: shortRegainOf(a.limits),
                      },
                  ]
                : []
        ),
        ...Object.entries(p.battleData.pools ?? {})
            .filter(
                ([key, pool]) => isPersistedPool(key) && !pool.volatile
            )
            .map(([key, pool]) => ({
                key,
                rest: pool.rest,
                regain: pool.regain,
            })),
    ];

    const own = new Set(perRest.map((a) => a.key));

    const kept = Object.entries(prev ?? {}).filter(([k]) => !own.has(k));

    const used = perRest.flatMap(({ key, rest, regain }) => {
        const n = p.battleData.abilityUsage?.[key]?.battle ?? 0;

        return n > 0
            ? [[key, { used: n, rest, ...(regain && { regain }) }] as const]
            : [];
    });

    return Object.fromEntries([...kept, ...used]);
}

const paidWithoutSlots = (p: BattleParticipant) =>
    !!p.spellcasting.layer &&
    Object.keys(p.spellcasting.spellSlots).length === 0;

/** The absolute part of the write-back; what the battle adds to the sheet goes through `addBattleGains` */
export function battleResultOutcome(
    r: CharacterResources,
    p: BattleParticipant,
    rules: Ruleset
): PersistOutcome {
    const { maxHp, currentHp: hp, tempHp, status } = p.combatStats;

    const dead = status === CombatStatus.DEAD;

    const next: CharacterResources = {
        ...r,
        tempHp: dead || !hasTempHp(rules) ? undefined : tempHp,
        dead: dead || undefined,
        charges: battleCharges(r.charges, p),
        shortRestOpen: undefined,
    };

    const written = dead
        ? { ...next, hp: 0 }
        : withHp(next, Math.max(0, hp), maxHp);

    const parts = ruleSystemOf(rules).participant?.persist ?? [];

    const outcome = parts.reduce(
        (acc, part) => part({ participant: p, rules }, acc),
        { resources: written } as PersistOutcome
    );

    // a battle paid another way says nothing about the slots spent before it
    const resources = paidWithoutSlots(p)
        ? { ...outcome.resources, slotsSpent: r.slotsSpent }
        : outcome.resources;

    return { ...outcome, resources: compactResources(resources) };
}

export const applyBattleResult = (
    r: CharacterResources,
    p: BattleParticipant,
    rules: Ruleset
): CharacterResources => battleResultOutcome(r, p, rules).resources;

export function battleResultLogData(
    before: CharacterResources,
    after: CharacterResources,
    p: BattleParticipant,
    battleId: string
): Record<string, unknown> {
    const { maxHp, currentHp: hp, status } = p.combatStats;

    return {
        battleId,
        hpBefore: currentHp(before, maxHp),
        hpAfter: Math.max(0, hp),
        maxHp,
        dead: status === CombatStatus.DEAD,
        slotsSpent: paidWithoutSlots(p) ? {} : (after.slotsSpent ?? {}),
    };
}
