import {
    type MeleeContext,
    meleeContextOf,
    meleeTest,
    type PresetRolls,
} from './melee-test';

import { rollDie } from '@/lib/utils/common/dice';
import type { ResolvedAttack } from '@/lib/utils/rules/systems/types';
import { isHelpless } from '@/systems/wfrp/rules/combat/attack-mods/helpless';
import { fateSpendsOn } from '@/systems/wfrp/rules/combat/crit/fate';
import { hitLocation } from '@/systems/wfrp/rules/combat/damage/location';
import { withTalentMomentum } from '@/systems/wfrp/rules/combat/momentum';
import {
    counterCritOf,
    detailsOf,
    negateByFate,
    toResult,
    withCounterCrit,
} from '@/systems/wfrp/rules/combat/resolve-attack/result';
import {
    type AttackSetup,
    markFortune,
    markFree,
} from '@/systems/wfrp/rules/combat/resolve-attack/setup';
import { withBlackpowder } from '@/systems/wfrp/rules/combat/resolve-attack/steps/blackpowder';
import { resolveHelplessFor } from '@/systems/wfrp/rules/combat/resolve-attack/steps/helpless';
import { withReactionStrike } from '@/systems/wfrp/rules/combat/resolve-attack/steps/reaction-strike';
import { withRiposte } from '@/systems/wfrp/rules/combat/resolve-attack/steps/riposte';
import { offerTrade } from '@/systems/wfrp/rules/combat/resolve-attack/steps/trade-damage';
import {
    canTrapBlade,
    TRAP_BLADE_COST,
    trapBladeResult,
} from '@/systems/wfrp/rules/combat/trap-blade';
import { qualityImpaleCrit } from '@/systems/wfrp/rules/equipment/quality-effects';
import { applyFortune } from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { freeRerollOf } from '@/systems/wfrp/rules/percentile/fortune/free-reroll';
import { isSuccess } from '@/systems/wfrp/rules/percentile/psych-test';
import { withWfrpState } from '@/systems/wfrp/rules/state';

type CritOutcome = NonNullable<ReturnType<typeof counterCritOf>>;

interface MeleeOnce {
    roll: number;
    defenderRaw: number | undefined;
    resolved: ResolvedAttack;
    trap?: { crit: CritOutcome; parrySl: number };
}

function meleeDetails(
    s: AttackSetup,
    m: MeleeContext,
    result: ReturnType<typeof meleeTest>,
    hit: boolean
) {
    const { spent, personal, unopposed } = m;

    return detailsOf(
        result.attacker,
        result.netSl,
        {
            ...s.locationOf(hit),
            ...s.modsDetail,
            ...(s.dangerous(
                result.attacker.roll,
                isSuccess(result.attacker.outcome)
            ) && { fumble: true as const }),
            ...(!unopposed && {
                defender: {
                    kind: result.defender.kind,
                    roll: result.defender.roll,
                    sl: result.defender.sl,
                    target: result.defender.target,
                },
                opposed: true,
            }),
            ...(spent &&
                (personal
                    ? { momentumAdvantage: true as const }
                    : { momentumUsed: true })),
        },
        s.split,
        s.fumbles
    );
}

function meleeOnce(
    s: AttackSetup,
    m: MeleeContext,
    presetRolls: PresetRolls
): MeleeOnce {
    const { ctx, edition } = s;

    const { attacker, target, attack, rng } = ctx;

    const { spent, personal, unopposed, canon, defence } = m;

    const result = meleeTest(s, m, presetRolls);

    const hit = result.isHit && !s.fumbled(result.attacker.roll);

    const details = meleeDetails(s, m, result, hit);

    const counterCrit =
        edition.woundModel === 'critical' &&
        result.defender.outcome === 'critical'
            ? counterCritOf(
                  hitLocation(rollDie(100, rng), s.split),
                  ctx.rules,
                  rng
              )
            : undefined;

    const resolved = toResult(
        ctx,
        details,
        hit,
        {
            spent,
            gainedBy: result.attackerWon
                ? 'attacker'
                : unopposed
                  ? null
                  : 'defender',
        },
        personal
            ? { parried: !unopposed && result.defender.kind === 'parry' }
            : undefined,
        hit &&
            isSuccess(result.attacker.outcome) &&
            qualityImpaleCrit(s.refs, result.attacker.roll, s.gear)
    );

    const withTalents = personal
        ? withTalentMomentum(resolved, ctx, isSuccess(result.defender.outcome))
        : resolved;

    const tracked: ResolvedAttack = withRiposte(
        s,
        canon && hit
            ? {
                  ...withTalents,
                  attackerUpdate: (p) =>
                      withWfrpState(withTalents.attackerUpdate?.(p) ?? p, {
                          meleeHit: true,
                      }),
              }
            : withTalents,
        result,
        defence?.weapon,
        unopposed
    );

    const trap =
        counterCrit &&
        canon &&
        result.defender.kind === 'parry' &&
        canTrapBlade(target, attacker, attack, defence?.weapon)
            ? { crit: counterCrit, parrySl: result.defender.sl }
            : undefined;

    return {
        roll: result.attacker.roll,
        defenderRaw: unopposed ? undefined : result.defender.rawRoll,
        resolved:
            counterCrit && !trap
                ? withCounterCrit(
                      tracked,
                      counterCrit,
                      edition,
                      attacker.basicInfo.name,
                      ctx
                  )
                : tracked,
        trap,
    };
}

function settleTrap(s: AttackSetup, r: MeleeOnce): ResolvedAttack {
    if (!r.trap) return r.resolved;

    const { attacker, target, attack, rng } = s.ctx;

    const caught = s.ctx.crit?.negate?.({
        holder: target,
        actorId: attacker.basicInfo.id,
        cost: TRAP_BLADE_COST,
    });

    if (!caught)
        return withCounterCrit(
            r.resolved,
            r.trap.crit,
            s.edition,
            attacker.basicInfo.name,
            s.ctx
        );

    const { attackerUpdate, line } = trapBladeResult({
        defender: target,
        attacker,
        incoming: attack,
        parrySl: r.trap.parrySl,
        participants: s.ctx.participants,
        map: s.ctx.map,
        rules: s.ctx.rules,
        rng,
    });

    return {
        ...r.resolved,
        attackerUpdate: (p) =>
            attackerUpdate(r.resolved.attackerUpdate?.(p) ?? p),
        lines: [...r.resolved.lines, line],
    };
}

export function resolveMelee(s: AttackSetup): ResolvedAttack {
    const { ctx, edition } = s;

    if (s.canonMods && isHelpless(ctx.target)) return resolveHelplessFor(s);

    const m = meleeContextOf(s);

    const { result, fortune, free } = applyFortune<MeleeOnce>(
        (preset, first) =>
            meleeOnce(
                s,
                m,
                first
                    ? { attacker: preset, defender: first.defenderRaw }
                    : { attacker: preset }
            ),
        s.fortuneInput,
        (r) => r.resolved.isHit,
        ctx.manualRoll,
        {
            repeat: fateSpendsOn(ctx.rules),
            free: freeRerollOf(ctx.attacker, 'failedTest'),
        }
    );

    return withBlackpowder(
        ctx,
        edition,
        s.refs,
        markFortune(
            s,
            markFree(
                s,
                withReactionStrike(
                    s,
                    offerTrade(
                        s,
                        negateByFate(ctx, settleTrap(s, result), edition)
                    )
                ),
                free
            ),
            fortune
        )
    );
}
