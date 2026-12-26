import { formulaContext } from '@/lib/utils/abilities/engine/core/formula/flat';
import type { SummonScaling } from '@/lib/utils/abilities/schema/effects/effects';
import { tryEvaluateFormula } from '@/lib/utils/battle/common/formula-evaluator';
import { multiattackAbilities } from '@/lib/utils/units/monster';
import type { BattleParticipant } from '@/types/battle';

export interface ScalingContext {
    caster: BattleParticipant;
    slotLevel: number;
    spellLevel: number;
    spellDc: number;
    spellAttack: number;
}

export interface ResolvedScaling {
    hp?: number;
    ac?: number;
    attackBonus?: number;
    damage?: number;
    attacks?: number;
}

const FIELDS = ['hp', 'ac', 'attackBonus', 'damage', 'attacks'] as const;

export function resolveSummonScaling(
    s: SummonScaling | undefined,
    ctx: ScalingContext
): ResolvedScaling {
    if (!s) return {};

    const vars = {
        ...formulaContext(ctx.caster, undefined, JSON.stringify(s)),
        slotLevel: ctx.slotLevel,
        spellLevel: ctx.spellLevel,
        spellDc: ctx.spellDc,
        spellAttack: ctx.spellAttack,
        casterMaxHp: ctx.caster.combatStats.maxHp,
    };

    const out: ResolvedScaling = {};

    for (const key of FIELDS) {
        const formula = s[key];

        if (!formula) continue;

        const value = tryEvaluateFormula(formula, vars);

        if (value !== null) out[key] = Math.floor(value);
    }

    return out;
}

export function withMultiattack(
    p: BattleParticipant,
    attacks: number
): BattleParticipant {
    const kept = p.battleData.resolvedAbilities.filter(
        (a) => a.id !== 'multiattack'
    );

    return {
        ...p,
        battleData: {
            ...p.battleData,
            resolvedAbilities: [
                ...kept,
                ...multiattackAbilities({
                    id: p.basicInfo.id,
                    name: p.basicInfo.name,
                    multiattack: attacks,
                }),
            ],
        },
    };
}

export function applyResolvedScaling(
    p: BattleParticipant,
    r: ResolvedScaling
): BattleParticipant {
    const hp = r.hp !== undefined ? Math.max(1, r.hp) : undefined;

    const scaled: BattleParticipant = {
        ...p,
        combatStats: {
            ...p.combatStats,
            ...(hp !== undefined && { maxHp: hp, currentHp: hp }),
            ...(r.ac !== undefined && { armorClass: r.ac }),
        },
        battleData: {
            ...p.battleData,
            attacks: p.battleData.attacks.map((a) => ({
                ...a,
                ...(r.attackBonus !== undefined && {
                    attackBonus: r.attackBonus,
                }),
                ...(r.damage !== undefined && {
                    damageBonus: (a.damageBonus ?? 0) + r.damage,
                }),
            })),
        },
    };

    return r.attacks !== undefined
        ? withMultiattack(scaled, Math.max(1, r.attacks))
        : scaled;
}
