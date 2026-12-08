import { ATTACK_SLOT } from '../slots';
import { traitEffects } from '../traits/read';

import { resolvedAbilitiesOf } from '@/lib/utils/battle/kit';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

type FlawEffect = Extract<
    ReturnType<typeof traitEffects>[number],
    { kind: 'wfrpWeaponFlaw' }
>;

const flawEffects = (
    abilities: readonly ResolvedAbility[],
    flaw: FlawEffect['flaw'],
    attack: BattleAttack
): FlawEffect[] => {
    const group = ATTACK_SLOT.read(attack.system)?.group;

    return traitEffects(abilities).flatMap((e) =>
        e.kind === 'wfrpWeaponFlaw' &&
        e.flaw === flaw &&
        (!e.groups || (group !== undefined && e.groups.includes(group)))
            ? [e]
            : []
    );
};

/** Powder Hand: the wielder never fumbles on the Dangerous flaw of this weapon */
export const ignoresDangerous = (
    p: BattleParticipant,
    attack: BattleAttack
): boolean =>
    flawEffects(resolvedAbilitiesOf(p), 'dangerous', attack).some(
        (e) => e.ignore
    );

/** Swift Reload lowers the Reload rating; at 0 the weapon needs no reload */
export const tuneWfrpReload = (
    attacks: BattleAttack[],
    abilities: readonly ResolvedAbility[]
): BattleAttack[] =>
    attacks.map((a) => {
        const reload = a.ammo?.reload;

        if (!a.ammo || !reload) return a;

        const by = flawEffects(abilities, 'reload', a).reduce(
            (sum, e) => sum - (e.by ?? 0),
            0
        );

        if (by === 0) return a;

        const { reload: _drop, ...rest } = a.ammo;

        const left = Math.max(0, reload - by);

        return { ...a, ammo: left > 0 ? { ...rest, reload: left } : rest };
    });
