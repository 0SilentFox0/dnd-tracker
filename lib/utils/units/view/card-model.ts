import { AttackType } from '@/lib/constants/battle';
import type { AbilityFlowSummary } from '@/lib/utils/abilities/segments';
import { signed } from '@/lib/utils/common/format/format';
import { getUnitImmunities } from '@/lib/utils/races/race-effects';
import { ownColumnsOf, statProfileOf } from '@/lib/utils/rules/systems/stats';
import type {
    RuleSystemDefinition,
    StatProfile,
} from '@/lib/utils/rules/systems/types';
import { unitAttackTotals } from '@/lib/utils/units/view/attack-totals';
import type { UnitListRow } from '@/lib/utils/units/view/list-row';
import { ratingLabel } from '@/lib/utils/units/view/rating';
import type { UnitStatblock } from '@/types/content/units';
import type { TextRef } from '@/types/text';

/** Null = the system of the campaign has no such value */
export interface UnitCardModel extends StatProfile {
    id: string;
    name: string;
    level: number | null;
    avatar: string | null;
    typeLine: Pick<UnitStatblock, 'creatureType' | 'size'>;
    hp: number;
    /** The system's own word for hit points; null = the word of the screen */
    hpName: TextRef | null;
    ac: number | null;
    stats: {
        initiative: number | null;
        speed: number | null;
        cr: string | null;
        xp: number | null;
        passivePerception: number | null;
    };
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
    unit: UnitListRow,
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
    unit: UnitListRow,
    system?: RuleSystemDefinition
): UnitCardModel {
    const own = ownColumnsOf(system, unit);

    const rated = !!system?.progression.unitRating;

    return {
        id: unit.id,
        name: unit.name,
        level: own('level'),
        avatar: unit.avatar,
        typeLine: {
            creatureType: unit.statblock?.creatureType,
            size: unit.statblock?.size,
        },
        hp: unit.maxHp,
        hpName: system?.progression.hpLabel.prefix ?? null,
        ac: own('armorClass'),
        stats: {
            initiative: own('initiative'),
            speed: own('speed'),
            cr: !rated || unit.cr == null ? null : ratingLabel(unit.cr),
            xp: rated ? (unit.xp ?? null) : null,
            passivePerception:
                unit.statblock?.senses?.passivePerception ?? null,
        },
        ...statProfileOf(system, unit),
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
