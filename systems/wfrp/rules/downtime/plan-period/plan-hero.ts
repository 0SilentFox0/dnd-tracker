import { currentHp, withHp } from '@/lib/utils/characters/resources/hp';
import {
    bonus,
    skillTarget,
} from '@/systems/wfrp/rules/characteristics/derive';
import { foldCharacteristics } from '@/systems/wfrp/rules/characteristics/fold';
import { tickAilments } from '@/systems/wfrp/rules/downtime/ailments';
import { REST_HEAL_MULTIPLIER } from '@/systems/wfrp/rules/downtime/constants';
import { rollEvent } from '@/systems/wfrp/rules/downtime/event';
import {
    healFumbleWounds,
    healWounds,
    rollDailyRecovery,
} from '@/systems/wfrp/rules/downtime/heal';
import {
    downtimeModsOf,
    healWoundsOf,
} from '@/systems/wfrp/rules/downtime/mods';
import {
    dutyOf,
    markOf,
    reduceNearest,
} from '@/systems/wfrp/rules/downtime/plan-period/duty';
import { endeavoursOf } from '@/systems/wfrp/rules/downtime/plan-period/endeavours';
import { finishHero } from '@/systems/wfrp/rules/downtime/plan-period/finish';
import type {
    Ctx,
    Duty,
    Finish,
    PeriodHero,
    PlannedHero,
} from '@/systems/wfrp/rules/downtime/plan-period/types';
import type {
    Ailment,
    DowntimeState,
    PeriodSummary,
} from '@/systems/wfrp/rules/downtime/types';
import { WFRP_TEST_GROUPS } from '@/systems/wfrp/rules/percentile/test-groups';

export function dailyRecovery(
    h: PeriodHero,
    ctx: Ctx,
    start: number,
    endurance: number
): number {
    const { canon, input } = ctx;

    const tb = bonus(foldCharacteristics(h.characteristics, input.rules), 't');

    const restful = endeavoursOf(h, canon).some((e) => e.kind === 'rest');

    let hp = start;

    if (canon && hp < h.maxHp)
        for (let day = 0; day < input.days; day++)
            hp = Math.min(
                h.maxHp,
                hp +
                    rollDailyRecovery({
                        endurance,
                        tb,
                        rested: restful,
                        bonus: healWoundsOf(h.talentAbilities),
                        rng: input.rng,
                    }).healed
            );

    return hp;
}

export function periodSummary(
    ctx: Ctx,
    parts: {
        h: PeriodHero;
        duty: Duty;
        incapacitated: boolean;
        healedNow: number;
        afterFumble: number;
        hp: number;
        report: Ailment[] extends never ? never : PeriodSummary['ailments'];
        event: PeriodSummary['event'];
    }
): PeriodSummary {
    const { h, duty, incapacitated, healedNow, afterFumble, hp } = parts;

    const outcome = ctx.outcomes.get(h.id);

    const first = outcome?.[0];

    return {
        ...(incapacitated ? { skipped: 'incapacitated' as const } : {}),
        healed: healedNow,
        ...(hp > afterFumble ? { recovered: hp - afterFumble } : {}),
        ...(duty.hardlyWorking ? { hardlyWorking: true } : {}),
        ...(duty.burden ? { burden: duty.burden } : {}),
        ...(first?.summary ? { endeavour: first.summary } : {}),
        ...(ctx.canon && outcome
            ? { endeavours: outcome.flatMap((o) => o.summary ?? []) }
            : {}),
        ailments: parts.report,
        event: parts.event,
    };
}

function beforeOf(
    h: PeriodHero,
    prev: DowntimeState,
    duty: Duty
): Finish['before'] {
    return {
        ...(h.resources.hp !== undefined ? { hp: h.resources.hp } : {}),
        ailments: prev.ailments,
        ...(prev.training ? { training: prev.training } : {}),
        ...(duty.career && h.career ? { career: markOf(h.career.state) } : {}),
    };
}

function healedOf(
    h: PeriodHero,
    ctx: Ctx,
    incapacitated: boolean,
    tendHeal: number
): number {
    if (ctx.canon) return h.maxHp;

    const rest =
        h.characteristics.downtime?.endeavour?.kind === 'rest' &&
        !incapacitated;

    return healWounds({
        current: currentHp(h.resources, h.maxHp),
        max: h.maxHp,
        tb: bonus(foldCharacteristics(h.characteristics, ctx.input.rules), 't'),
        days: ctx.input.days,
        multiplier: rest ? REST_HEAL_MULTIPLIER : 1,
        bonus: tendHeal,
    });
}

const DISEASE_REF = {
    skill: 'endurance',
    characteristic: 't',
    groups: [WFRP_TEST_GROUPS.resistDisease],
} as const;

const diseaseModsOf = (h: PeriodHero) =>
    h.talentAbilities?.length
        ? downtimeModsOf(
              h.talentAbilities,
              { kind: 'rest', params: {} },
              DISEASE_REF
          )
        : undefined;

export function planHero(h: PeriodHero, ctx: Ctx): PlannedHero {
    const { input, edition } = ctx;

    const { days } = input;

    const prev: DowntimeState = h.characteristics.downtime ?? { ailments: [] };

    const incapacitated = currentHp(h.resources, h.maxHp) === 0;

    const duty = dutyOf(h, ctx, incapacitated);

    const fin: Finish = { h, prev, duty, before: beforeOf(h, prev, duty) };

    if (h.resources.dead)
        return finishHero(ctx, fin, h.resources, prev.ailments, {
            skipped: 'dead',
            healed: 0,
            ailments: [],
        });

    const presets = input.presets?.[h.id];

    const tend = ctx.tendBonus.get(h.id);

    const current = currentHp(h.resources, h.maxHp);

    const healed = healedOf(h, ctx, incapacitated, tend?.heal ?? 0);

    const endurance =
        skillTarget(
            foldCharacteristics(h.characteristics, input.rules),
            'endurance'
        )?.target ?? 0;

    const ticked = tickAilments(
        reduceNearest(prev.ailments, tend?.days ?? 0),
        days,
        {
            endurance,
            rng: input.rng,
            presetRolls: presets?.ailments,
            slModel: edition.slModel,
            mods: diseaseModsOf(h),
        }
    );

    const event = rollEvent(input.rules, input.rng, presets?.event);

    const lossHp = Math.max(0, healed - ticked.wounds - (event.wounds ?? 0));

    const fumbled = ctx.tendFumbles.get(h.id) ?? 0;

    const afterFumble = fumbled
        ? lossHp - healFumbleWounds(fumbled, lossHp)
        : lossHp;

    const hp = dailyRecovery(h, ctx, afterFumble, endurance);

    const summary = periodSummary(ctx, {
        h,
        duty,
        incapacitated,
        healedNow: healed - current,
        afterFumble,
        hp,
        report: ticked.report,
        event,
    });

    return finishHero(
        ctx,
        fin,
        withHp(h.resources, hp, h.maxHp),
        ticked.ailments,
        summary
    );
}
