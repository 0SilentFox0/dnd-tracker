import { EffectMarker } from '@/lib/constants/battle';
import { dynamicTextRef } from '@/lib/i18n/translate/text-ref';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import {
    type ActionFlow,
    getP,
    put,
} from '@/lib/utils/battle/common/action-flow';
import { economyOf } from '@/lib/utils/battle/economy/access';
import { grantExtraActions } from '@/lib/utils/battle/participant/helpers';
import { addActiveEffect } from '@/lib/utils/battle/turn/effects';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { CriticalEffect, CriticalEffectType } from '@/types/battle/crits';
import type { TextRef } from '@/types/text';

type EffectSpec = {
    idPart: string;
    type: ActiveEffect['type'];
    legacy?: string;
    legacyValue?: number;
    duration?: number;
    modifiers?: StaticEffect[];
    consumeOn?: ActiveEffect['consumeOn'];
    expireAtTurnEnd?: boolean;
};

const SKIP_ACTION_CERTAIN = 100;

/** Derived from state, not clock/counter: a crit-choice re-run must produce the same id. */
function freeEffectId(p: BattleParticipant, prefix: string) {
    const taken = new Set((p.battleData.activeEffects ?? []).map((e) => e.id));

    let n = 0;

    while (taken.has(`${prefix}-${n}`)) n++;

    return `${prefix}-${n}`;
}

const DISADVANTAGE: StaticEffect = { kind: 'flag', flag: 'disadvantage' };

const MARK: StaticEffect = { kind: 'flag', flag: 'advantageForAttackers' };

/** Modifier-like crit effects are StaticEffects; condition markers stay in `effects`, where battle-turn and disabled-attacks read them. */
const SPECS: Record<
    CriticalEffectType,
    EffectSpec | ((effect: CriticalEffect) => EffectSpec) | null
> = {
    advantage_next_attack: {
        idPart: 'advantage',
        type: 'buff',
        modifiers: [{ kind: 'flag', flag: 'advantage', attackKind: 'all' }],
        consumeOn: 'ownAttack',
        expireAtTurnEnd: true,
    },
    disadvantage_next_attack: {
        idPart: 'disadvantage',
        type: 'debuff',
        modifiers: [DISADVANTAGE],
        consumeOn: 'ownAttack',
        expireAtTurnEnd: true,
    },
    ac_debuff: (effect) => ({
        idPart: 'ac-debuff',
        type: 'debuff',
        modifiers: [
            {
                kind: 'modifyStat',
                stat: 'armor',
                flat:
                    typeof effect.effect.value === 'number'
                        ? effect.effect.value
                        : -2,
            },
        ],
    }),
    combo_attack: {
        idPart: 'combo',
        type: 'debuff',
        modifiers: [DISADVANTAGE],
        consumeOn: 'ownAttack',
    },
    block_bonus_action: {
        idPart: 'block-bonus',
        type: 'debuff',
        legacy: EffectMarker.NO_BONUS_ACTION,
    },
    advantage_on_target: {
        idPart: 'advantage-on-target',
        type: 'debuff',
        modifiers: [MARK],
        consumeOn: 'attackAgainst',
        expireAtTurnEnd: true,
    },
    advantage_on_self: {
        idPart: 'advantage-on-self',
        type: 'debuff',
        modifiers: [MARK],
        consumeOn: 'attackAgainst',
        expireAtTurnEnd: true,
    },
    prone: {
        idPart: 'prone',
        type: 'condition',
        modifiers: [MARK, DISADVANTAGE],
        expireAtTurnEnd: true,
    },
    weakened_next_hit: {
        idPart: 'weakened',
        type: 'debuff',
        legacy: 'weakened_next_hit',
        legacyValue: 0.5,
        consumeOn: 'ownHit',
        expireAtTurnEnd: true,
    },
    lose_action: {
        idPart: 'no-action',
        type: 'debuff',
        legacy: EffectMarker.SKIP_ACTION,
        legacyValue: SKIP_ACTION_CERTAIN,
        duration: 1,
    },
    ac_buff: (effect) => ({
        idPart: 'ac-buff',
        type: 'buff',
        modifiers: [
            {
                kind: 'modifyStat',
                stat: 'armor',
                flat:
                    typeof effect.effect.value === 'number'
                        ? effect.effect.value
                        : 2,
            },
        ],
    }),
    negate_damage: null,
    negate_effects: null,
    extra_action: {
        idPart: 'extra-action',
        type: 'buff',
        modifiers: [{ kind: 'modifyStat', stat: 'actionsPerTurn', flat: 1 }],
        expireAtTurnEnd: true,
    },
    double_damage: null,
    max_damage: null,
    additional_damage: null,
    free_attack: null,
    ignore_reactions: null,
    simple_miss: null,
    lose_bonus_action: null,
    provoke_opportunity_attack: null,
    lose_reaction: null,
};

function specFor(effect: CriticalEffect): EffectSpec | null {
    const spec = SPECS[effect.effect.type];

    return typeof spec === 'function' ? spec(effect) : spec;
}

type CritTable = 'attack' | 'save';

const critKey = (
    effect: Pick<CriticalEffect, 'id' | 'type'>,
    table: CritTable
) => `battleTerms.crits.${table}.${effect.type}.${effect.id}`;

export const critNameRef = (
    effect: Pick<CriticalEffect, 'id' | 'type'>,
    table: CritTable = 'attack'
): TextRef => dynamicTextRef(`${critKey(effect, table)}.name`);

export const critEffectId = (
    effect: Pick<CriticalEffect, 'id' | 'type'>,
    table: CritTable = 'attack'
) => `crit.${table}.${effect.type}.${effect.id}`;

export interface CritFlavor {
    index: number;
    attacker: string;
    target: string;
}

/** 1-based flavor number, the same pick for the same seed. */
export function critFlavorIndex(
    effect: CriticalEffect,
    seed: {
        battleId: string;
        round: number;
        attackerId: string;
        targetId: string;
        suffix?: string;
    }
): number {
    const key = `${seed.battleId}:${seed.round}:${seed.attackerId}:${seed.targetId}${seed.suffix ? `:${seed.suffix}` : ''}`;

    let sum = 0;

    for (let i = 0; i < key.length; i++) sum += key.charCodeAt(i);

    return effect.flavorCount > 0 ? (sum % effect.flavorCount) + 1 : 0;
}

export function critFlavorOf(
    effect: CriticalEffect,
    attacker: string,
    target: string,
    seed: Parameters<typeof critFlavorIndex>[1]
): CritFlavor {
    return { index: critFlavorIndex(effect, seed), attacker, target };
}

export function applyCriticalEffect(
    participant: BattleParticipant,
    effect: CriticalEffect,
    currentRound: number,
    rules: Ruleset,
    opts: { offTurn?: boolean; source?: string; table?: CritTable } = {}
): BattleParticipant {
    const updated = { ...participant };

    switch (effect.effect.type) {
        case 'lose_bonus_action':
            return economyOf(rules).lose(updated, ['minor']);
        case 'lose_reaction':
            return economyOf(rules).lose(updated, ['reaction']);
        case 'free_attack':
            return opts.offTurn
                ? updated
                : grantExtraActions(updated, 1, rules);
    }

    const spec = specFor(effect);

    if (!spec) return updated;

    const base =
        effect.effect.type === 'combo_attack' && !opts.offTurn
            ? grantExtraActions(updated, 1, rules)
            : updated;

    const duration = spec.duration ?? effect.effect.duration ?? 1;

    const table = opts.table ?? 'attack';

    return {
        ...base,
        battleData: {
            ...base.battleData,
            activeEffects: addActiveEffect(
                base,
                {
                    id: freeEffectId(
                        base,
                        `critical-${spec.idPart}-${currentRound}${opts.source ? `-${opts.source}` : ''}`
                    ),
                    name: critEffectId(effect, table),
                    label: critNameRef(effect, table),
                    type: spec.type,
                    description: dynamicTextRef(
                        `${critKey(effect, table)}.description`
                    ),
                    duration,
                    effects: spec.legacy
                        ? [{ type: spec.legacy, value: spec.legacyValue ?? 1 }]
                        : [],
                    ...(spec.modifiers && { abilityEffects: spec.modifiers }),
                    ...(spec.consumeOn && { consumeOn: spec.consumeOn }),
                    ...(spec.expireAtTurnEnd
                        ? { expireAtTurnEnd: true }
                        : { countdownAtTurnStart: true }),
                },
                currentRound
            ),
        },
    };
}

export function applyAttackCritToFlow(
    flow: ActionFlow,
    effect: CriticalEffect,
    ids: { attackerId: string; targetId: string },
    opts: { offTurn: boolean }
): void {
    const who =
        effect.effect.target === 'target'
            ? ids.targetId
            : effect.effect.target === 'self'
              ? ids.attackerId
              : null;

    if (who)
        put(
            flow,
            applyCriticalEffect(
                getP(flow, who),
                effect,
                flow.ctx.round,
                flow.ctx.rules,
                opts
            )
        );
}
