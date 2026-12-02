import { getNonMagicBranchDpr, getSpellDprFromBranchLevels } from './dpr';
import { damageKey, spellResistances } from './resist';

import type { AbilityKey } from '@/lib/constants/abilities';
import { AttackType } from '@/lib/constants/battle';
import { MIN_UNIT_STAT, TYPICAL_TARGETS } from '@/lib/constants/battle-balance';
import { textRef } from '@/lib/i18n/text-ref';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { calculateAttackBonus } from '@/lib/utils/battle/attack/bonus';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { averageAttackDamage } from '@/lib/utils/battle/damage/average';
import {
    applyHeroDmDamageMultiplier,
    heroMagicMultiplier,
} from '@/lib/utils/battle/damage/hero-dm-multiplier';
import { getEffectiveArmorClass } from '@/lib/utils/battle/participant/helpers';
import { savesOf } from '@/lib/utils/battle/saves/access';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import {
    averageOf,
    diceAverage,
    parseDiceLenient,
} from '@/lib/utils/common/dice';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BranchLevel } from '@/lib/utils/skills/progression';
import { spellDice } from '@/lib/utils/spells/model/dice';
import {
    readSpellDefinition,
    spellEffects,
    spellResolution,
    spellTargeting,
} from '@/lib/utils/spells/model/read';
import type { SpellTargeting } from '@/lib/utils/spells/model/schema';
import { monsterSaveDc, unitXp } from '@/lib/utils/units/monster';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type {
    CharacterDprBreakdown,
    UnitSpellPower,
} from '@/types/battle-setup';

export type { UnitSpellPower };

export interface UnitStats {
    unitId: string;
    name: string;
    dpr: number;
    hp: number;
    kpi: number;
    level: number;
    raceId: string | null;
    ac?: number;
    attackBonus?: number;
    /** Best weapon's `kind:damageType` (party profile when the unit is an ally). */
    damageKey?: string;
    resist?: Record<string, number>;
    spell?: UnitSpellPower;
    summon?: boolean;
    cr?: number;
    xp?: number;
}

export interface GetCharacterStatsParams {
    participant: BattleParticipant;
    rules: Ruleset;
    branchLevels?: Record<string, BranchLevel> | null;
    magicMainSkillIds?: Set<string> | null;
}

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

    if (monster) weaponDpr *= Math.max(1, unit.multiattack ?? 1);

    const mental = {
        intelligence: unit.intelligence ?? 10,
        wisdom: unit.wisdom ?? 10,
        charisma: unit.charisma ?? 10,
    };

    const saveDcBase = unit.saveDcBase ?? 8;

    const saveDc = monster
        ? monsterSaveDc(saveDcBase, unit.proficiencyBonus ?? 0, mental)
        : saveDcBase + (unit.proficiencyBonus ?? 0);

    const xp = unitXp(unit);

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
    };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

function bestAttack(
    p: BattleParticipant,
    type: AttackType,
    rules: Ruleset
): { avg: number; attack: BattleAttack } {
    const own = p.battleData.attacks.filter(
        (a) => attackKindOf(a.type) === type
    );

    const options: BattleAttack[] =
        own.length > 0
            ? own
            : [
                  {
                      name: '',
                      type,
                      attackBonus: 0,
                      damageDice: '',
                      damageType: 'physical',
                  } as BattleAttack,
              ];

    return options
        .map((attack) => ({
            avg: averageAttackDamage(p, attack, rules, [p]).total,
            attack,
        }))
        .reduce((best, o) => (o.avg > best.avg ? o : best));
}

export function getCharacterStats({
    participant,
    rules,
    branchLevels,
    magicMainSkillIds,
}: GetCharacterStatsParams): {
    dpr: number;
    hp: number;
    level: number;
    kpi: number;
    spellDpr: number;
    toHit: number;
    ac: number;
    weaponDpr: number;
    damageKey: string;
    saves: Record<AbilityKey, number>;
    spellResist: Record<string, number>;
    dprBreakdown: CharacterDprBreakdown;
} {
    const melee = bestAttack(participant, AttackType.MELEE, rules);

    const ranged = bestAttack(participant, AttackType.RANGED, rules);

    const meleeAvg = melee.avg;

    const rangedAvg = ranged.avg;

    const physicalDpr = Math.max(meleeAvg, rangedAvg);

    const best = (rangedAvg > meleeAvg ? ranged : melee).attack;

    const toHit = calculateAttackBonus(participant, best, rules, [participant]);

    const levels = branchLevels ?? {};

    const magicIds = magicMainSkillIds ?? new Set<string>();

    const racialMagicPercent = collectModifiers(
        [participant],
        participant.basicInfo.id,
        { damage: { kind: 'magic' } }
    ).percent;

    const spellDpr =
        getSpellDprFromBranchLevels(levels, magicIds) *
        heroMagicMultiplier(participant) *
        (1 + racialMagicPercent / 100);

    const bestKindMultiplier = applyHeroDmDamageMultiplier(
        participant,
        attackKindOf(best.type),
        1
    ).multiplier;

    const nonMagicDpr =
        getNonMagicBranchDpr(levels, magicIds) * bestKindMultiplier;

    const dpr = physicalDpr + spellDpr + nonMagicDpr;

    const weaponDpr = physicalDpr + nonMagicDpr;

    const hp = participant.combatStats.maxHp;

    return {
        dpr,
        hp,
        level: participant.abilities.level,
        kpi: hp > 0 ? dpr / hp : 0,
        spellDpr,
        toHit,
        ac: getEffectiveArmorClass(participant),
        weaponDpr,
        damageKey: damageKey(attackKindOf(best.type), best.damageType),
        saves: savesOf(rules).modifiers(participant),
        spellResist: spellResistances(participant),
        dprBreakdown: {
            physicalDpr,
            meleeAvg,
            rangedAvg,
            spellDpr,
            nonMagicDpr,
            logLines: [
                textRef('battleSetup.dprBreakdown.physical', {
                    melee: String(round1(meleeAvg)),
                    ranged: String(round1(rangedAvg)),
                    physical: String(round1(physicalDpr)),
                }),
                textRef('battleSetup.dprBreakdown.spell', {
                    value: String(round1(spellDpr)),
                }),
                textRef('battleSetup.dprBreakdown.nonMagic', {
                    value: String(round1(nonMagicDpr)),
                }),
                textRef('battleSetup.dprBreakdown.total', {
                    physical: String(round1(physicalDpr)),
                    spell: String(round1(spellDpr)),
                    nonMagic: String(round1(nonMagicDpr)),
                    total: String(round1(dpr)),
                }),
            ],
        },
    };
}
