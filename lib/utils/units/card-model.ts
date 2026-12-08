import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { AttackType } from '@/lib/constants/battle';
import { challengeLabel } from '@/lib/constants/challenge';
import type { AbilityFlowSummary } from '@/lib/utils/abilities/segments';
import {
    getAbilityModifier,
    getAttackAbilityModifier,
} from '@/lib/utils/common/calculations';
import { signed } from '@/lib/utils/common/format';
import { getUnitImmunities } from '@/lib/utils/races/race-effects';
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

function actionsOf(unit: Unit): UnitCardModel['actions'] {
    if (!Array.isArray(unit.attacks)) return [];

    return unit.attacks.map(a => {
        const type = a.type ?? AttackType.MELEE;

        const mod = getAttackAbilityModifier(unit, type);

        return {
            name: a.name,
            kind: type === AttackType.RANGED ? 'ranged' : 'melee',
            range: a.range,
            toHit: a.attackBonus,
            damage: `${a.damageDice || '1d6'}${mod ? signed(mod) : ''}`,
            damageType: a.damageType,
        };
    });
}

export function unitCardModel(unit: Unit): UnitCardModel {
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
            cr: unit.cr == null ? null : challengeLabel(unit.cr),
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
        actions: actionsOf(unit),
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
