import { type BaseDamage, baseDamage } from './base-damage';
import { asLocation, sideOf } from './location';
import { damageResult, damageStep, wardSaved } from './steps';

import { AttackType } from '@/lib/constants/battle';
import { attackKindOf, gridOf, textRef } from '@/lib/utils/battle/kit';
import type {
    DamageCtx,
    DamageResult,
    MitigateCtx,
    MitigateResult,
} from '@/lib/utils/rules/systems/types';
import type { WfrpConditionKey } from '@/systems/wfrp/constants/conditions';
import { value } from '@/systems/wfrp/rules/characteristics/derive';
import { helplessKillsOf, isHelpless } from '@/systems/wfrp/rules/combat/attack-mods/helpless';
import { applyWfrpCrit } from '@/systems/wfrp/rules/combat/crit/effect';
import { type CritResult, rollCrit } from '@/systems/wfrp/rules/combat/crit/table';
import { martyrRedirect } from '@/systems/wfrp/rules/combat/martyr';
import { markedApAt, participantChars, withArmourWear } from '@/systems/wfrp/rules/combat/participant';
import { pointBlankBetween } from '@/systems/wfrp/rules/combat/weapons/range-band';
import { weaponOnHit } from '@/systems/wfrp/rules/combat/weapons/refs';
import { isBrokenWeapon } from '@/systems/wfrp/rules/combat/weapons/wear';
import { applyWfrpConditionTo } from '@/systems/wfrp/rules/conditions/apply';
import { reduceWfrpCondition } from '@/systems/wfrp/rules/conditions/reduce';
import { editionOf } from '@/systems/wfrp/rules/edition';
import {
    type QualityInflict,
    qualityInflicts,
    qualityStunsOnHead,
} from '@/systems/wfrp/rules/equipment/quality-effects';
import {
    freeRerollOf,
    withoutFreeReroll,
} from '@/systems/wfrp/rules/percentile/fortune/free-reroll';
import { BREATH_CONDITION } from '@/systems/wfrp/rules/traits/constants';
import { withFireWounds } from '@/systems/wfrp/rules/traits/regeneration';
import { attackWardSource } from '@/systems/wfrp/rules/traits/size';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

/** Impenetrable (p306) */
const isOddDouble = (roll: number | undefined): boolean =>
    roll !== undefined &&
    roll > 0 &&
    roll < 100 &&
    roll % 11 === 0 &&
    (roll / 11) % 2 === 1;

const critRank = (c: CritResult) =>
    c.death ? Infinity : Number(c.id.split('.')[1]);

const rollMitigationCrit = (
    ctx: MitigateCtx,
    tb: number,
    { twice, keepBetter }: { twice: boolean; keepBetter: boolean }
): CritResult => {
    const rollOnce = () =>
        rollCrit(
            asLocation(ctx.location),
            ctx.rules,
            ctx.rng, { side: sideOf(ctx.location), tb, keepBetter }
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
            participant = reduceWfrpCondition(
                participant,
                key,
                'all'
            ).participant;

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
            const applied = applyWfrpCrit(
                participant,
                crit,
                round,
                edition,
                react
            );

            participant = applied.participant;

            message = applied.message;
        }

        return { participant, message: message ?? '' };
    };
}

/** Rule `edition.helplessKills`: a hit on a helpless target kills it (p166 optional) */
const killsOutright = (
    { attacker, target, attack, rules, map }: MitigateCtx,
    canonGear: boolean
): boolean =>
    canonGear &&
    helplessKillsOf(rules) &&
    isHelpless(target) &&
    target.combatStats.currentHp > 0 &&
    (attackKindOf(attack.type) === AttackType.MELEE ||
        pointBlankBetween(attacker, target, rules, gridOf(map)));

/** Conditions the weapon or the breath lays on, minus what the weapon forbids, and those it lifts */
function conditionsOf(
    { attacker, attack }: MitigateCtx,
    { base, refs, breath, stats }: BaseDamage,
    gear: ReturnType<typeof editionOf>['gearModel'],
    location: ReturnType<typeof asLocation>
) {
    const hit = base.total > 0;

    const breathCondition =
        breath && hit && breath in BREATH_CONDITION
            ? [BREATH_CONDITION[breath as keyof typeof BREATH_CONDITION]]
            : [];

    const { remove, block } = hit
        ? weaponOnHit(attacker, attack)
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

    return {
        conditions: inflicted.filter((c) => !block.includes(c.key)),
        remove,
    };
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

    const gear = edition.gearModel;

    const slain = killsOutright(ctx, gear === 'canon');

    if (ctx.amount <= 0 && !slain) return damageResult();

    if (gear === 'canon' && isBrokenWeapon(attacker, ctx.attack))
        return damageResult();

    const warded = wardSaved(target, ctx.rng, attackWardSource(ctx.attack));

    if (warded) return warded;

    const computed = baseDamage(ctx, soakBonus, edition, location);

    if (!computed) return damageResult();

    const { base, steps, effect, breath, stats } = computed;

    if (slain && base.total < target.combatStats.currentHp) {
        steps.push(
            damageStep(
                'helplessKill',
                target.combatStats.currentHp - base.total
            )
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
        (edition.woundModel === 'critical' || target.combatStats.currentHp > 0)
            ? rollMitigationCrit(ctx, stats?.tb ?? 0, {
                  twice: effect.minDamage === 0 && gear === 'canon',
                  keepBetter,
              })
            : undefined;

    if (crit?.bonusDamage) steps.push(damageStep('crit', crit.bonusDamage));

    const hit = base.total > 0;

    const { conditions, remove } = conditionsOf(ctx, computed, gear, location);

    const wear = (effect.armourWear ?? 0) + (breath === 'acid' && hit ? 1 : 0);

    if (!crit && !conditions.length && !wear && !remove.length)
        return damageResult(base.total, steps);

    const total = base.total + (crit?.bonusDamage ?? 0);

    return {
        ...damageResult(total, steps),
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
            remove,
            fire: breath === 'fire' && hit,
            crit,
            total,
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
