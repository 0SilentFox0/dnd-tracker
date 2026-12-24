import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { AttackType } from '@/lib/constants/battle';
import type { AbilityFlowSummary } from '@/lib/utils/abilities/segments';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import { signed } from '@/lib/utils/common/format';
import { getUnitImmunities } from '@/lib/utils/races/race-effects';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import { unitAttackTotals } from '@/lib/utils/units/attack-totals';
import { ratingLabel } from '@/lib/utils/units/rating';
import type { Unit, UnitStatblock } from '@/types/units';

const HIGH_SCORE = 14;

export interface UnitCardModel {
    id: string;
    name: string;
    level: number;
    avatar: string | null;
    typeLine: Pick<UnitStatblock, 'creatureType' | 'size'>;
    hp: number;
    ac: number;
    stats: {
        initiative: number;
        speed: number;
        cr: string | null;
        xp: number | null;
        passivePerception: number | null;
    };
    abilities: Array<{
        key: AbilityKey;
        score: number;
        mod: number;
        high: boolean;
    }>;
    actions: Array<{
        name: string;
        kind: 'melee' | 'ranged';
        range?: string;
        toHit: number;
        damage: string;
        damageType: string;
    }>;
    facts: { immunities: string[]; multiattack: number | null; legendary: number | null };
    traits: AbilityFlowSummary[];
    hasMagic: boolean;
}

const actionsOf = (
    unit: Unit,
    system: RuleSystemDefinition | undefined
): UnitCardModel['actions'] =>
    unitAttackTotals(unit, system).map(({ attack, toHit, damageMod }) => ({
        name: attack.name,
        kind: attack.type === AttackType.RANGED ? 'ranged' : 'melee',
        range: attack.range,
        toHit,
        damage: `${attack.damageDice || '1d6'}${damageMod ? signed(damageMod) : ''}`,
        damageType: attack.damageType,
    }));

export function unitCardModel(
    unit: Unit,
    system?: RuleSystemDefinition
): UnitCardModel {
    return {
        id: unit.id,
        name: unit.name,
        level: unit.level,
        avatar: unit.avatar,
        typeLine: {
            creatureType: unit.statblock?.creatureType,
            size: unit.statblock?.size,
        },
        hp: unit.maxHp,
        ac: unit.armorClass,
        stats: {
            initiative: unit.initiative,
            speed: unit.speed,
            cr: unit.cr == null ? null : ratingLabel(unit.cr),
            xp: unit.xp ?? null,
            passivePerception:
                unit.statblock?.senses?.passivePerception ?? null,
        },
        abilities: ABILITY_KEYS.map(key => {
            const score = unit[key];

            return {
                key,
                score,
                mod: getAbilityModifier(score),
                high: score >= HIGH_SCORE,
            };
        }),
        actions: actionsOf(unit, system),
        facts: {
            immunities: getUnitImmunities(unit),
            multiattack: unit.multiattack && unit.multiattack > 1 ? unit.multiattack : null,
            legendary: unit.legendaryActions || null,
        },
        traits: unit.abilitySummary ?? [],
        hasMagic:
            (unit.spellcasting?.spells?.length ?? 0) > 0 ||
            (unit.knownSpells?.length ?? 0) > 0,
    };
}
