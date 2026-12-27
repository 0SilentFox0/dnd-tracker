import { damageKey } from './resist';
import type { UnitStats } from './stats';

import { AttackType } from '@/lib/constants/battle';
import { MIN_UNIT_STAT, TYPICAL_TARGETS } from '@/lib/constants/battle/balance';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import {
    averageOf,
    diceAverage,
    parseDiceLenient,
} from '@/lib/utils/common/dice';
import { spellDice } from '@/lib/utils/spells/model/dice';
import {
    readSpellDefinition,
    spellEffects,
    spellResolution,
    spellTargeting,
} from '@/lib/utils/spells/model/read';
import type { SpellTargeting } from '@/lib/utils/spells/model/schema';
import { monsterSaveDc } from '@/lib/utils/units/monster';
import type { UnitSpellPower } from '@/types/battle/setup';

export interface UnitSpellInput {
    dice?: number | null;
    targeting?: unknown;
    resolution?: unknown;
    spellEffects?: unknown;
}

export interface UnitStatsInput {
    id: string;
    name: string;
    maxHp: number;
    level: number;
    raceId?: string | null;
    strength?: number;
    dexterity?: number;
    intelligence?: number;
    wisdom?: number;
    charisma?: number;
    maxTargets?: number | null;
    armorClass?: number;
    proficiencyBonus?: number;
    saveDcBase?: number;
    cr?: number | null;
    /** The base reads this unit's statblock (multiattack, mental-ability save DC) */
    statblock?: boolean;
    xp?: number | null;
    multiattack?: number | null;
    attacks: Array<{
        damageDice?: string;
        damageType?: string;
        type?: string;
        attackBonus?: number;
        targetType?: string;
        maxTargets?: number;
    }>;
    spells?: UnitSpellInput[];
}

function spellTargets(targeting: SpellTargeting): number {
    switch (targeting.kind) {
        case 'enemy':
            return 1;
        case 'area':
        case 'template':
            return targeting.side === 'ally'
                ? 0
                : Math.min(
                      typeof targeting.maxTargets === 'number'
                          ? targeting.maxTargets
                          : TYPICAL_TARGETS,
                      TYPICAL_TARGETS
                  );
        case 'allEnemies':
        case 'everyone':
            return TYPICAL_TARGETS;
        default:
            return 0;
    }
}

type BestSpell = Pick<UnitSpellPower, 'dpr' | 'damageType' | 'save'>;

function bestSpell(
    spells: UnitSpellInput[],
    unit: { level: number },
    saveDc: number
): BestSpell | null {
    let best: BestSpell | null = null;

    for (const [index, s] of spells.entries()) {
        const row = {
            id: String(index),
            dice: s.dice,
            targeting: s.targeting,
            resolution: s.resolution,
            spellEffects: s.spellEffects,
        };

        const targets = spellTargets(spellTargeting(row));

        const damage = spellEffects(row).find((e) => e.kind === 'dealDamage');

        const dice = spellDice(
            { kind: 'unit', level: unit.level },
            { dice: readSpellDefinition(row).dice, groupId: null },
            () => null
        );

        if (
            !damage ||
            damage.kind !== 'dealDamage' ||
            targets === 0 ||
            dice.count === 0
        )
            continue;

        const share = damage.falloff
            ? damage.falloff.slice(0, targets).reduce((a, b) => a + b, 0) / 100
            : targets;

        const dpr = ((dice.count * (dice.sides + 1)) / 2) * share;

        if (best && dpr <= best.dpr) continue;

        const resolution = spellResolution(row);

        const save =
            resolution.kind === 'save'
                ? {
                      ability: resolution.ability,
                      dc: saveDc,
                      half: resolution.onSuccess === 'half',
                  }
                : undefined;

        best = {
            dpr,
            damageType: damage.damageType ?? 'magic',
            ...(save && { save }),
        };
    }

    return best;
}

export function getUnitStats(unit: UnitStatsInput): UnitStats {
    const strMod = getAbilityModifier(unit.strength ?? 10);

    const dexMod = getAbilityModifier(unit.dexterity ?? 10);

    const attacks = Array.isArray(unit.attacks) ? unit.attacks : [];

    let weaponDpr = 0;

    let weaponToHit: number | undefined;

    let weaponKey: string | undefined;

    for (const a of attacks) {
        const isRanged = (a.type as string) === AttackType.RANGED;

        const avg =
            averageOf(parseDiceLenient((a.damageDice as string) || '1d6')) +
            (isRanged ? dexMod : strMod);

        const reach =
            a.targetType === 'aoe'
                ? a.maxTargets || unit.maxTargets || 1
                : unit.maxTargets || 1;

        const targets = isRanged ? Math.min(reach, TYPICAL_TARGETS) : 1;

        if (weaponToHit === undefined || avg * targets > weaponDpr) {
            weaponDpr = Math.max(weaponDpr, avg * targets);
            weaponToHit =
                (a.attackBonus ?? 0) +
                (isRanged ? dexMod : strMod) +
                (unit.proficiencyBonus ?? 0);
            weaponKey = damageKey(
                isRanged ? AttackType.RANGED : AttackType.MELEE,
                a.damageType
            );
        }
    }

    const monster = unit.statblock === true;

    const strikes = monster ? Math.max(1, unit.multiattack ?? 1) : 1;

    weaponDpr *= strikes;

    const mental = {
        intelligence: unit.intelligence ?? 10,
        wisdom: unit.wisdom ?? 10,
        charisma: unit.charisma ?? 10,
    };

    const saveDcBase = unit.saveDcBase ?? 8;

    const saveDc = monster
        ? monsterSaveDc(saveDcBase, unit.proficiencyBonus ?? 0, mental)
        : saveDcBase + (unit.proficiencyBonus ?? 0);

    const xp = unit.xp ?? null;

    const spell = bestSpell(unit.spells ?? [], unit, saveDc);

    const spellDpr = spell?.dpr ?? 0;

    const dpr = Math.max(
        MIN_UNIT_STAT,
        Math.max(weaponDpr, spellDpr) || diceAverage('1d6')
    );

    const weaponLeads = weaponToHit !== undefined && weaponDpr >= spellDpr;

    const attackBonus =
        unit.proficiencyBonus !== undefined && weaponLeads
            ? weaponToHit
            : undefined;

    const hp = Math.max(MIN_UNIT_STAT, unit.maxHp);

    return {
        unitId: unit.id,
        name: unit.name,
        dpr,
        hp,
        kpi: dpr / hp,
        level: unit.level,
        raceId: unit.raceId ?? null,
        ...(unit.armorClass !== undefined && { ac: unit.armorClass }),
        ...(attackBonus !== undefined && { attackBonus }),
        ...(weaponLeads && weaponKey && { damageKey: weaponKey }),
        ...(spell &&
            !weaponLeads && {
                spell: {
                    ...spell,
                    weaponDpr: weaponDpr || diceAverage('1d6'),
                    ...(unit.proficiencyBonus !== undefined &&
                        weaponToHit !== undefined && { weaponToHit }),
                },
            }),
        ...(monster && unit.cr != null && { cr: unit.cr }),
        ...(xp !== null && { xp }),
        ...(weaponLeads && strikes > 1 && { strikes }),
    };
}
