import { value } from '../characteristics/derive';
import {
    applyWfrpConditionTo,
    reduceWfrpCondition,
} from '../conditions/apply';
import { editionOf } from '../edition';
import { hasQuality, QUALITY_REGISTRY } from '../equipment/qualities';
import {
    qualityEffects,
    type QualityInflict,
    qualityInflicts,
    qualityStunsOnHead,
} from '../equipment/quality-effects';
import { reverseRoll } from '../percentile';
import { ATTACK_SLOT } from '../slots';
import { wfrpState } from '../state';
import { breathDamage } from '../traits/breath';
import { BREATH_CONDITION } from '../traits/constants';
import { FRENZY_DAMAGE_BONUS, hasFury, isFrenzied } from '../traits/frenzy';
import { grantedApAt } from '../traits/granted-armour';
import { withFireWounds } from '../traits/regeneration';
import {
    attackWardSource,
    sizeDamageBonus,
    sizeMeleeDamage,
    wardRoll,
} from '../traits/size';
import { helplessKillsOf, isHelpless } from './attack-mods/helpless';
import { applyWfrpCrit } from './crit-effect';
import { type CritResult, rollCrit } from './crit-table';
import { computeWfrpDamage } from './damage';
import { talentDamage } from './damage-bonus';
import { asLocation, sideOf } from './location';
import { martyrRedirect } from './martyr';
import { chargeSb } from './mounted';
import {
    apAt,
    markedApAt,
    nonMetalApAt,
    participantChars,
    participantStats,
    withArmourWear,
} from './participant';
import { pointBlankBetween } from './range-band';
import { weaponDamageOf, weaponOnHit, weaponRefsOf } from './weapon-refs';
import { canonWeaponUse } from './weapon-use';
import { isBrokenWeapon, wornWeaponDamage } from './weapon-wear';

import { AttackType } from '@/lib/constants/battle';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { attackKindOf, dynamicTextRef, textRef } from '@/lib/utils/battle/kit';
import { EXPLODE_SAFETY_CAP, rollDie } from '@/lib/utils/common/dice';
import type {
    DamageCtx,
    DamageResult,
    MitigateCtx,
    MitigateResult,
    MitigateStep,
} from '@/lib/utils/rules/systems/types';
import type { WfrpConditionKey } from '@/systems/wfrp/constants/conditions';
import {
    freeRerollOf,
    withoutFreeReroll,
} from '@/systems/wfrp/rules/percentile/free-reroll';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

const step = (key: string, value: number): MitigateStep => ({
    key,
    value,
    label: dynamicTextRef(
        key in QUALITY_REGISTRY
            ? `wfrpEquipment.qualities.${key}`
            : `battleWfrp.damage.steps.${key}`
    ),
    side: key === 'tb' || key === 'ap' ? 'target' : 'attacker',
});

/** Impenetrable (p306) */
const isOddDouble = (roll: number | undefined): boolean =>
    roll !== undefined &&
    roll > 0 &&
    roll < 100 &&
    roll % 11 === 0 &&
    (roll / 11) % 2 === 1;

/** Partial (p306) */
const partialIgnored = (roll: number | undefined): boolean =>
    roll !== undefined && reverseRoll(roll === 0 ? 100 : roll) % 2 === 0;

const critRank = (c: CritResult) =>
    c.death ? Infinity : Number(c.id.split('.')[1]);

const totalLabel = textRef('battleWfrp.damage.total');

const wardResult = (
    target: MitigateCtx['target'],
    rng: MitigateCtx['rng'],
    attack: MitigateCtx['attack']
): MitigateResult | undefined => {
    const ward = wardRoll(target, rng, attackWardSource(attack));

    if (!ward?.saved) return undefined;

    return {
        amount: 0,
        steps: [
            {
                key: 'ward',
                value: 0,
                label: textRef('battleWfrp.damage.steps.ward', {
                    roll: ward.roll,
                    ward: ward.threshold,
                }),
                side: 'target',
            },
        ],
        totalLabel,
    };
};

const rollMitigationCrit = (
    ctx: MitigateCtx,
    tb: number,
    { twice, keepBetter }: { twice: boolean; keepBetter: boolean }
): CritResult => {
    const rollOnce = () =>
        rollCrit(
            asLocation(ctx.location),
            ctx.rules,
            ctx.rng,
            undefined,
            0,
            sideOf(ctx.location),
            tb,
            keepBetter
        );

    if (!twice) return rollOnce();

    const [a, b] = [rollOnce(), rollOnce()];

    return critRank(b) < critRank(a) ? b : a;
};

function mitigationAfterHit({
    attacker,
    edition,
    location,
    wear,
    conditions,
    remove,
    fire,
    crit,
    total,
    react,
}: {
    attacker: MitigateCtx['attacker'];
    edition: ReturnType<typeof editionOf>;
    location: ReturnType<typeof asLocation>;
    wear: number;
    conditions: QualityInflict[];
    remove: WfrpConditionKey[];
    fire: boolean;
    crit: CritResult | undefined;
    total: number;
    react: { rng: MitigateCtx['rng']; rules: MitigateCtx['rules'] };
}): NonNullable<MitigateResult['afterHit']> {
    return (p, round) => {
        let participant = wear ? withArmourWear(p, location, wear) : p;

        let message: LogLine | undefined = wear
            ? textRef('battleWfrp.log.armourWorn', {
                  target: p.basicInfo.name,
                  amount: wear,
              })
            : undefined;

        for (const key of remove)
            participant = reduceWfrpCondition(participant, key, 'all').participant;

        for (const { key, strength } of conditions) {
            const applied = applyWfrpConditionTo(participant, {
                rng: react.rng,
                key,
                ...(strength !== undefined && { strength }),
                round,
                edition,
                sourceName: attacker.basicInfo.name,
            });

            participant = applied.participant;

            message = applied.messages[0] ?? message;
        }

        if (fire) participant = withFireWounds(participant, total);

        if (crit) {
            const applied = applyWfrpCrit(participant, crit, round, edition, react);

            participant = applied.participant;

            message = applied.message;
        }

        return { participant, message: message ?? '' };
    };
}

function baseDamage(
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

    const frenzyBonus = frenzyDamage(attacker, ctx);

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
            ...(frenzyBonus ? [{ key: 'frenzy', value: frenzyBonus }] : []),
            ...(talent.value
                ? [{ key: 'damageBonus', value: talent.value }]
                : []),
        ],
        minDamage: effect.minDamage,
    });

    const steps = base.steps
        .filter((s) => s.key === 'weapon' || s.value !== 0)
        .map((s) => step(s.key, s.value));

    const raw = base.steps.reduce((sum, s) => sum + s.value, 0);

    if (base.total !== raw) steps.push(step('minimum', base.total - raw));

    return { base, steps, refs, effect, breath, stats };
}

const FURY_DIE = 10;

/** d10 that rolls again on a 10 */
const explodingD10 = (rng: MitigateCtx['rng']): number => {
    let total = 0;

    for (let i = 0; i < EXPLODE_SAFETY_CAP; i++) {
        const roll = rollDie(FURY_DIE, rng);

        total += roll;

        if (roll !== FURY_DIE) break;
    }

    return total;
};

function frenzyDamage(attacker: BattleParticipant, ctx: MitigateCtx): number {
    if (
        !isFrenzied(attacker) ||
        attackKindOf(ctx.attack.type) !== AttackType.MELEE
    )
        return 0;

    if (!hasFury(attacker)) return FRENZY_DAMAGE_BONUS;

    return wfrpState(attacker).meleeHit === true ? 0 : explodingD10(ctx.rng);
}

export function mitigateWfrpDamage(
    ctx: MitigateCtx,
    soakBonus = 0
): MitigateResult {
    const { attacker, target } = ctx;

    const martyr = martyrRedirect(
        target,
        ctx.participants,
        attacker.basicInfo.id
    );

    if (martyr) {
        const taken = mitigateWfrpDamage(
            { ...ctx, target: martyr.guardian, participants: undefined },
            martyr.soakBonus
        );

        return { ...taken, redirectTo: martyr.guardian.basicInfo.id };
    }

    const location = asLocation(ctx.location);

    const edition = editionOf(ctx.rules);

    const slain =
        edition.gearModel === 'canon' &&
        helplessKillsOf(ctx.rules) &&
        isHelpless(target) &&
        target.combatStats.currentHp > 0 &&
        (attackKindOf(ctx.attack.type) === AttackType.MELEE ||
            pointBlankBetween(attacker, target, ctx.rules, gridOf(ctx.map)));

    if (ctx.amount <= 0 && !slain) return { amount: 0, steps: [], totalLabel };

    if (edition.gearModel === 'canon' && isBrokenWeapon(attacker, ctx.attack))
        return { amount: 0, steps: [], totalLabel };

    const warded = wardResult(target, ctx.rng, ctx.attack);

    if (warded) return warded;

    const computed = baseDamage(ctx, soakBonus, edition, location);

    if (!computed) return { amount: 0, steps: [], totalLabel };

    const { base, steps, refs, effect, breath, stats } = computed;

    const gear = edition.gearModel;

    const counted = edition.woundModel === 'critical';

    if (slain && base.total < target.combatStats.currentHp) {
        steps.push(
            step('helplessKill', target.combatStats.currentHp - base.total)
        );

        base.total = target.combatStats.currentHp;
    }

    const impenetrable =
        gear === 'canon' &&
        isOddDouble(ctx.attackRoll) &&
        markedApAt(stats, 'impenetrable', location) > 0;

    const keepBetter = freeRerollOf(attacker, 'critInflicted');

    const crit =
        ctx.crit &&
        !impenetrable &&
        (counted || target.combatStats.currentHp > 0)
            ? rollMitigationCrit(ctx, stats?.tb ?? 0, {
                  twice: effect.minDamage === 0 && gear === 'canon',
                  keepBetter,
              })
            : undefined;

    if (crit?.bonusDamage) steps.push(step('crit', crit.bonusDamage));

    const hit = base.total > 0;

    const breathCondition =
        breath && hit && breath in BREATH_CONDITION
            ? [BREATH_CONDITION[breath as keyof typeof BREATH_CONDITION]]
            : [];

    const onHit = hit
        ? weaponOnHit(attacker, ctx.attack)
        : { remove: [], block: [] };

    const inflicted: QualityInflict[] = [
        ...breathCondition.map((key) => ({ key })),
        ...qualityInflicts(
            refs,
            gear,
            location,
            value(participantChars(attacker), 's')
        ),
        ...(location === 'head' &&
        qualityStunsOnHead(refs, gear) &&
        base.total >= (stats?.tb ?? 0)
            ? [{ key: 'stunned' as const }]
            : []),
    ];

    const conditions = inflicted.filter((c) => !onHit.block.includes(c.key));

    const wear = (effect.armourWear ?? 0) + (breath === 'acid' && hit ? 1 : 0);

    if (!crit && !conditions.length && !wear && !onHit.remove.length)
        return { amount: base.total, steps, totalLabel };

    return {
        amount: base.total + (crit?.bonusDamage ?? 0),
        steps,
        totalLabel,
        ...(crit &&
            keepBetter && {
                attackerUpdate: (a: BattleParticipant) =>
                    withoutFreeReroll(a, 'critInflicted'),
            }),
        afterHit: mitigationAfterHit({
            attacker,
            edition,
            location,
            wear,
            conditions,
            remove: onHit.remove,
            fire: breath === 'fire' && hit,
            crit,
            total: base.total + (crit?.bonusDamage ?? 0),
            react: { rng: ctx.rng, rules: ctx.rules },
        }),
    };
}

export const wfrpDamage = (ctx: DamageCtx): DamageResult => ({
    doubleDice: false,
    mitigated:
        ctx.hit &&
        mitigateWfrpDamage({ ...ctx.hit, rules: ctx.rules, crit: ctx.crit }),
});
