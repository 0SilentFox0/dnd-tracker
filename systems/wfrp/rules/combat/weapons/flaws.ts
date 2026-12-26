import { resolvedAbilitiesOf } from '@/lib/utils/battle/kit';
import { ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import { traitEffectsOf } from '@/systems/wfrp/rules/traits/read';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

type FlawEffect = ReturnType<typeof traitEffectsOf<'wfrpWeaponFlaw'>>[number];

const flawsOf = (
    effects: readonly FlawEffect[],
    flaw: FlawEffect['flaw'],
    attack: BattleAttack
): FlawEffect[] => {
    const group = ATTACK_SLOT.read(attack.system)?.group;

    return effects.filter(
        (e) =>
            e.flaw === flaw &&
            (!e.groups || (group !== undefined && e.groups.includes(group)))
    );
};

/** Powder Hand: the wielder never fumbles on the Dangerous flaw of this weapon */
export const ignoresDangerous = (
    p: BattleParticipant,
    attack: BattleAttack
): boolean =>
    flawsOf(
        traitEffectsOf(resolvedAbilitiesOf(p), 'wfrpWeaponFlaw'),
        'dangerous',
        attack
    ).some((e) => e.ignore);

/** Swift Reload lowers the Reload rating; at 0 the weapon needs no reload */
export const tuneWfrpReload = (
    attacks: BattleAttack[],
    abilities: readonly ResolvedAbility[]
): BattleAttack[] => {
    const flaws = traitEffectsOf(abilities, 'wfrpWeaponFlaw');

    return attacks.map((a) => {
        const reload = a.ammo?.reload;

        if (!a.ammo || !reload) return a;

        const by = flawsOf(flaws, 'reload', a).reduce(
            (sum, e) => sum - (e.by ?? 0),
            0
        );

        if (by === 0) return a;

        const { reload: _drop, ...rest } = a.ammo;

        const left = Math.max(0, reload - by);

        return { ...a, ammo: left > 0 ? { ...rest, reload: left } : rest };
    });
};
