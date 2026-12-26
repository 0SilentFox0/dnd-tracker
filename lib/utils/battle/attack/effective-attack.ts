import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { GRANTED_ATTACK_PREFIX } from '@/lib/utils/battle/participant/sources/granted-attacks';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const overrideOf = (p: BattleParticipant, attack: BattleAttack) => {
    if (attack.id?.startsWith(GRANTED_ATTACK_PREFIX)) return undefined;

    const kind = attackKindOf(attack.type);

    return p.battleData.activeEffects.findLast(
        (e) =>
            e.weaponOverride &&
            (e.weaponOverride.appliesTo === 'all' ||
                e.weaponOverride.appliesTo === kind)
    )?.weaponOverride;
};

export function effectiveAttack(
    p: BattleParticipant,
    attack: BattleAttack
): BattleAttack {
    if (attack.overridden) return attack;

    const o = overrideOf(p, attack);

    if (!o) return attack;

    const damageType = o.damageType ?? attack.damageType;

    return {
        ...attack,
        overridden: true,
        damageDice: o.die ?? attack.damageDice,
        damageType,
        attackBonus: attack.attackBonus + (o.attackBonus ?? 0),
        ...((o.damageBonus || attack.damageBonus) && {
            damageBonus: (attack.damageBonus ?? 0) + (o.damageBonus ?? 0),
        }),
        ...(o.extraDice && {
            extraDamage: {
                dice: o.extraDice,
                type: o.extraDamageType ?? damageType,
            },
        }),
        ...(o.magical &&
            !attack.properties?.includes('magical') && {
                properties: attack.properties
                    ? `${attack.properties}, magical`
                    : 'magical',
            }),
        ...(o.ability && { abilityOverride: o.ability }),
    };
}
