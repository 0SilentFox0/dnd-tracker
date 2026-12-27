import { projectFields } from './field-rules';
import { ATTACK_FIELDS, EFFECT_FIELDS, GRANTED_FIELDS } from './player-fields';
import { withoutDcs, zeroDcs } from './redact-dcs';

import { AttackType } from '@/lib/constants/battle';
import type { AnyEffect } from '@/lib/utils/abilities/schema/effects/effects';
import type { ResolvedAbility } from '@/types/abilities';
import type { ActiveEffect, BattleAttack } from '@/types/battle';
import type { PendingEntry, PendingStrike } from '@/types/battle/checks';

function redactEffect(e: ActiveEffect): ActiveEffect {
    const { granted, grantedAttacks, weaponOverride } = e;

    return projectFields(e, EFFECT_FIELDS, {
        ...withoutDcs(e),
        granted:
            granted &&
            projectFields(granted, GRANTED_FIELDS, {
                abilities: redactAbilities(granted.abilities),
            }),
        grantedAttacks: grantedAttacks?.map(redactAttack),
        weaponOverride: weaponOverride && {
            appliesTo: weaponOverride.appliesTo,
            magical: weaponOverride.magical,
        },
    });
}

/** `targetId: ''` marks it: only who waits and for which ability */
const redactStrike = ({
    id,
    ownerId,
    abilityKey,
    round,
    ability,
}: PendingStrike): PendingStrike => ({
    kind: 'strike',
    id,
    ownerId,
    abilityKey,
    round,
    ability: {
        key: ability.key,
        name: ability.name,
        label: ability.label,
    },
    targetId: '',
    attackKind: AttackType.MELEE,
    usesReaction: false,
    refundable: false,
});

/** Only who waits and for which ability: no dice, numbers, branches or triggering event; `dice: ''` marks it. */
export function redactChecks(
    checks: readonly PendingEntry[],
    abilities: readonly ResolvedAbility[]
): PendingEntry[] {
    return checks.map((entry) => {
        if (entry.kind === 'strike') return redactStrike(entry);

        const { id, ownerId, abilityKey, round, fallback } = entry;

        const found = fallback ?? abilities.find((a) => a.key === abilityKey);

        return {
            id,
            ownerId,
            abilityKey,
            round,
            effectIndex: 0,
            depth: 0,
            event: { type: 'roundStart' },
            dice: '',
            bonus: 0,
            atLeast: 0,
            ...(found && { fallback: nameOnly(found) }),
        };
    });
}

export function nameOnly({
    key,
    name,
    label,
    source,
    trigger,
}: ResolvedAbility) {
    const view: Partial<ResolvedAbility> = {
        key,
        name,
        label,
        source,
        trigger,
        effects: [],
    };

    return view as ResolvedAbility;
}

export const redactEffects = (effects: ActiveEffect[]) =>
    effects.filter((e) => !e.concealed).map(redactEffect);

const SECRET_EFFECT_FLAGS = new Set(['resistance', 'spellAbsorb']);

export const redactAttack = (a: BattleAttack): BattleAttack => ({
    ...projectFields(a, ATTACK_FIELDS),
    attackBonus: 0,
    damageDice: '',
});

const isSecretFlag = (e: ResolvedAbility['effects'][number]) =>
    'flag' in e &&
    typeof e.flag === 'string' &&
    SECRET_EFFECT_FLAGS.has(e.flag);

// the thresholds and branches of a check are the DM's; the ability keeps its name
const isCheck = (e: ResolvedAbility['effects'][number]) =>
    (e as AnyEffect).kind === 'check';

export function redactAbilities(
    abilities: ResolvedAbility[]
): ResolvedAbility[] {
    return abilities.flatMap((a) => {
        const effects = a.effects.filter(
            (e) => !isSecretFlag(e) && !isCheck(e)
        );

        if (!effects.length && a.effects.length && !a.effects.some(isCheck))
            return [];

        const { key, name, label, source, trigger } = a;

        const allPublic = effects.length === a.effects.length;

        // collectModifiers/auraKey read id, condition and params; they stay only when nothing secret was cut
        const readable = allPublic
            ? { id: a.id, condition: a.condition, params: zeroDcs(a.params) }
            : {};

        return [
            {
                key,
                name,
                label,
                source,
                trigger,
                effects: zeroDcs(effects),
                ...readable,
            } as ResolvedAbility,
        ];
    });
}
