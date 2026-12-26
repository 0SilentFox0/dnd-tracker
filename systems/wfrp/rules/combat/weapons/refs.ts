import { UNARMED_ID } from './extract-attacks';

import { AttackType } from '@/lib/constants/battle';
import {
    attackKindOf,
    castValueOr,
    collectModifiers,
    resolveFlat,
} from '@/lib/utils/battle/kit';
import { unique } from '@/lib/utils/common/collections';
import type { WfrpConditionKey } from '@/systems/wfrp/constants/conditions';
import type { WfrpEffect } from '@/systems/wfrp/rules/ability-effects';
import type { QualityRef } from '@/systems/wfrp/rules/equipment/qualities';
import { ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

export type WeaponQualityEffect = Extract<
    WfrpEffect,
    { kind: 'wfrpWeaponQuality' }
>;

const covers = (e: WeaponQualityEffect, attack: BattleAttack): boolean => {
    if (e.appliesTo === 'all') return true;

    if (e.appliesTo === 'unarmed') return attack.id === UNARMED_ID;

    return (
        attackKindOf(attack.type) ===
        (e.appliesTo === 'ranged' ? AttackType.RANGED : AttackType.MELEE)
    );
};

/** Active `wfrpWeaponQuality` effects of the wielder that cover this attack */
export function weaponEffectsOf(
    wielder: BattleParticipant,
    attack: BattleAttack,
    participants: readonly BattleParticipant[] = [wielder]
): WeaponQualityEffect[] {
    const { entries } = collectModifiers(
        [...participants],
        wielder.basicInfo.id,
        {
            systemKind: 'wfrpWeaponQuality',
        }
    );

    return entries.flatMap((e) => {
        const effect = e.effect as WeaponQualityEffect | undefined;

        return effect && covers(effect, attack) ? [effect] : [];
    });
}

const grantedQualities = (e: WeaponQualityEffect): QualityRef[] =>
    (e.qualities ?? []).flatMap(({ minSl, ...ref }) =>
        minSl === undefined ||
        (e.castSl !== undefined &&
            (typeof e.castSl === 'number' ? e.castSl : 0) >= minSl)
            ? [ref]
            : []
    );

export function withEffectQualities(
    qualities: readonly QualityRef[],
    effects: readonly WeaponQualityEffect[]
): QualityRef[] {
    const granted = effects.flatMap(grantedQualities);

    if (!granted.length) return [...qualities];

    return [
        ...qualities.filter((q) => !granted.some((g) => g.key === q.key)),
        ...granted.filter(
            (g, i) => granted.findIndex((o) => o.key === g.key) === i
        ),
    ];
}

/** Slot qualities and flaws plus qualities granted by active effects (effect wins per key) */
export function weaponRefsOf(
    wielder: BattleParticipant,
    attack: BattleAttack,
    participants: readonly BattleParticipant[] = [wielder]
): { qualities: QualityRef[]; flaws: QualityRef[] } {
    const slot = ATTACK_SLOT.read(attack.system);

    return {
        qualities: withEffectQualities(
            slot?.qualities ?? [],
            weaponEffectsOf(wielder, attack, participants)
        ),
        flaws: slot?.flaws ?? [],
    };
}

/** Conditions the weapon's active effects strip from a struck target and stop the weapon from inflicting */
export function weaponOnHit(
    wielder: BattleParticipant,
    attack: BattleAttack,
    participants: readonly BattleParticipant[] = [wielder]
): { remove: WfrpConditionKey[]; block: WfrpConditionKey[] } {
    const hits = weaponEffectsOf(wielder, attack, participants).flatMap((e) =>
        e.onHit ? [e.onHit] : []
    );

    return {
        remove: unique(hits.flatMap((h) => h.remove ?? [])),
        block: unique(hits.flatMap((h) => h.block ?? [])),
    };
}

export function weaponDamageOf(
    wielder: BattleParticipant,
    attack: BattleAttack,
    weapon: number,
    participants: readonly BattleParticipant[] = [wielder]
): { weapon: number; ignoreAp: boolean } {
    const effects = weaponEffectsOf(wielder, attack, participants);

    const formula = (e: WeaponQualityEffect) =>
        e.damage === undefined
            ? 0
            : typeof e.damage === 'string'
              ? resolveFlat({ formula: e.damage }, wielder)
              : castValueOr(e.damage, wielder);

    const set = effects.filter((e) => e.damageMode === 'set');

    const base = set.length ? Math.max(...set.map((e) => formula(e))) : weapon;

    const added = effects
        .filter((e) => e.damageMode !== 'set')
        .reduce((sum, e) => sum + formula(e), 0);

    return {
        weapon: base + added,
        ignoreAp: effects.some((e) => e.ignoreAp),
    };
}
