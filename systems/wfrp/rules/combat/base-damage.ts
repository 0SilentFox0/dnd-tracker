import { editionOf } from '../edition';
import { hasQuality } from '../equipment/qualities';
import { qualityEffects } from '../equipment/quality-effects';
import { wfrpExt } from '../extensions';
import { reverseRoll } from '../percentile';
import { ATTACK_SLOT } from '../slots';
import { breathDamage } from '../traits/breath';
import { grantedApAt } from '../traits/granted-armour';
import { sizeDamageBonus, sizeMeleeDamage } from '../traits/size';
import { computeWfrpDamage } from './damage';
import { talentDamage } from './damage-bonus';
import { damageSteps } from './damage-steps';
import { asLocation } from './location';
import { chargeSb } from './mounted';
import {
    apAt,
    markedApAt,
    nonMetalApAt,
    participantStats,
} from './participant';
import { weaponDamageOf, weaponRefsOf } from './weapon-refs';
import { canonWeaponUse } from './weapon-use';
import { wornWeaponDamage } from './weapon-wear';

import type { MitigateCtx } from '@/lib/utils/rules/systems/types';

/** Partial (p306) */
const partialIgnored = (roll: number | undefined): boolean =>
    roll !== undefined && reverseRoll(roll === 0 ? 100 : roll) % 2 === 0;

const groupDamage = (ctx: MitigateCtx) =>
    (wfrpExt(ctx.rules).combat?.damageBonus ?? [])
        .map((part) => part(ctx))
        .filter((extra) => extra.value !== 0);

export function baseDamage(
    ctx: MitigateCtx,
    soakBonus: number,
    edition: ReturnType<typeof editionOf>,
    location: ReturnType<typeof asLocation>
) {
    const { attacker, target } = ctx;

    const ownSb = participantStats(attacker)?.sb ?? 0;

    const sb =
        edition.actionsModel === 'canon' ? chargeSb(attacker, ownSb) : ownSb;

    const slot = ATTACK_SLOT.read(ctx.attack.system);

    const breath = edition.traitModel === 'canon' ? slot?.breath : undefined;

    if (breath === 'smoke') return undefined;

    const gear = edition.gearModel;

    const refs =
        gear === 'canon'
            ? canonWeaponUse(attacker, ctx.attack).refs
            : weaponRefsOf(attacker, ctx.attack);

    const effectDamage = weaponDamageOf(
        attacker,
        ctx.attack,
        gear === 'canon'
            ? wornWeaponDamage(ctx.weapon, attacker, ctx.attack)
            : ctx.weapon
    );

    const stats = participantStats(target);

    const talent = talentDamage(attacker, ctx.attack);

    const ignoredAp =
        gear === 'canon'
            ? Math.max(
                  (ctx.crit || talent.ignoreWeakpoints) &&
                      hasQuality(refs.qualities, 'impale')
                      ? markedApAt(stats, 'weakpoints', location)
                      : 0,
                  talent.ignorePartial || partialIgnored(ctx.attackRoll)
                      ? markedApAt(stats, 'partial', location)
                      : 0
              )
            : 0;

    const ap = effectDamage.ignoreAp
        ? 0
        : Math.max(
              0,
              Math.max(
                  breath === 'electricity'
                      ? nonMetalApAt(stats, location)
                      : apAt(stats, location),
                  grantedApAt(target, location)
              ) - ignoredAp
          );

    const { effect, steps: qualitySteps } = qualityEffects(
        refs,
        {
            attackRoll: ctx.attackRoll ?? 0,
            netSl: ctx.margin,
            crit: ctx.crit,
            sb,
            ap,
        },
        gear
    );

    const margin = effect.noSlDamage ? 0 : ctx.margin;

    const appliedSb = slot?.noSb ? 0 : sb;

    const size =
        edition.sizeModel === 'canon'
            ? sizeMeleeDamage(attacker, ctx.attack, sb, ctx.offTurn)
            : sizeDamageBonus(
                  attacker,
                  target,
                  effectDamage.weapon + appliedSb + margin
              );

    const base = computeWfrpDamage({
        weapon: breath
            ? breathDamage(breath, {
                  sb: participantStats(attacker)?.sb ?? 0,
                  tb: participantStats(attacker)?.tb ?? 0,
              })
            : effectDamage.weapon,
        sb: appliedSb,
        netSl: margin,
        size,
        tb: (stats?.tb ?? 0) + soakBonus,
        ap,
        extra: [
            ...qualitySteps,
            ...groupDamage(ctx),
            ...(talent.value
                ? [{ key: 'damageBonus', value: talent.value }]
                : []),
        ],
        minDamage: effect.minDamage,
    });

    return { base, steps: damageSteps(base), refs, effect, breath, stats };
}

export type BaseDamage = NonNullable<ReturnType<typeof baseDamage>>;
