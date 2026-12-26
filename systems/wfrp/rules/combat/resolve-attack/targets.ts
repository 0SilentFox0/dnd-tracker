import { AttackType } from '@/lib/constants/battle';
import {
    attackKindOf,
    type AttackRollResult,
    dynamicTextRef,
    type Ruleset,
    textRef,
} from '@/lib/utils/battle/kit';
import type { ResolveAttackCtx } from '@/lib/utils/rules/systems/types';
import { value } from '@/systems/wfrp/rules/characteristics/derive';
import { participantChars } from '@/systems/wfrp/rules/combat/participant';
import { selfTestMod } from '@/systems/wfrp/rules/conditions/test-mod';
import {
    EDITION_PROFILES,
    editionOf,
    type EditionProfile,
} from '@/systems/wfrp/rules/edition';
import {
    weaponSkillLabel,
    weaponSkillTarget,
} from '@/systems/wfrp/rules/edition/attack-skill';
import type { WfrpTestRef } from '@/systems/wfrp/rules/percentile/test-bonus';
import { ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const attackCharacteristicOf = (attack: BattleAttack) =>
    (attackKindOf(attack.type) === AttackType.RANGED ? 'bs' : 'ws') as
        | 'bs'
        | 'ws';

const attackBaseTargetOf = (
    attacker: BattleParticipant,
    attack: BattleAttack,
    edition?: Pick<EditionProfile, 'attackTarget'>,
    groupTarget?: number
): number => {
    if (groupTarget !== undefined) return groupTarget;

    const chars = participantChars(attacker);

    const characteristic = value(chars, attackCharacteristicOf(attack));

    if (edition?.attackTarget !== 'skill') return characteristic;

    return (
        weaponSkillTarget(
            chars,
            attackCharacteristicOf(attack) === 'bs' ? 'ranged' : 'melee',
            ATTACK_SLOT.read(attack.system)?.group
        ) ?? characteristic
    );
};

export const attackerTargetOf = (
    attacker: BattleParticipant,
    attack: BattleAttack,
    edition?: Pick<EditionProfile, 'attackTarget' | 'conditionModel'>,
    groupTarget?: number
): number =>
    attackBaseTargetOf(attacker, attack, edition, groupTarget) +
    selfTestMod(attacker, 'attack', edition ?? EDITION_PROFILES.legacy);

export const groupLabelOf = (group: string | undefined) =>
    group ? dynamicTextRef(`wfrpEquipmentEditor.groups.${group}`) : '';

// Best parry target among the defender's melee weapons; bare Weapon Skill without one.
export function parryTargetOf(
    defender: BattleParticipant,
    edition: Pick<EditionProfile, 'attackTarget'>
): number {
    const chars = participantChars(defender);

    const ws = value(chars, 'ws');

    if (edition.attackTarget !== 'skill') return ws;

    return (defender.battleData.attacks ?? []).reduce((best, a) => {
        if (attackKindOf(a.type) === AttackType.RANGED) return best;

        return Math.max(
            best,
            weaponSkillTarget(
                chars,
                'melee',
                ATTACK_SLOT.read(a.system)?.group
            ) ?? ws
        );
    }, ws);
}

/** The test an attack rolls, for modifiers that name a skill or characteristic */
export const attackTestRef = (attack: BattleAttack): WfrpTestRef => {
    const characteristic = attackCharacteristicOf(attack);

    const spec = ATTACK_SLOT.read(attack.system)?.group;

    return {
        skill: characteristic === 'bs' ? 'ranged' : 'melee',
        ...(spec && { spec }),
        characteristic,
        groups: ['inCombat'],
    };
};

export const wfrpAttackTarget = (
    attacker: BattleParticipant,
    attack: BattleAttack,
    rules: Ruleset
) => {
    const edition = editionOf(rules);

    const characteristic = attackCharacteristicOf(attack);

    const group = ATTACK_SLOT.read(attack.system)?.group;

    const skill =
        edition.attackTarget === 'skill' &&
        weaponSkillTarget(
            participantChars(attacker),
            characteristic === 'bs' ? 'ranged' : 'melee',
            group
        ) !== undefined
            ? weaponSkillLabel(
                  characteristic === 'bs' ? 'ranged' : 'melee',
                  group
              )
            : undefined;

    return {
        label:
            skill ??
            textRef(`gameTerms.characteristics.${characteristic}.label`),
        target: attackerTargetOf(attacker, attack, edition),
    };
};

export const wfrpAbortedRoll = (ctx: ResolveAttackCtx): AttackRollResult => ({
    isHit: false,
    isCritical: false,
    isCriticalFail: false,
    totalAttackValue: ctx.manualRoll ?? 0,
    attackBonus: 0,
    advantageUsed: false,
    chosenD20: ctx.manualRoll ?? 0,
});
