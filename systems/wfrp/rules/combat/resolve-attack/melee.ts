import { rollDie } from '@/lib/utils/common/dice';
import type { ResolvedAttack } from '@/lib/utils/rules/systems/types';
import {
    skillTarget,
    value,
} from '@/systems/wfrp/rules/characteristics/derive';
import { isHelpless } from '@/systems/wfrp/rules/combat/attack-mods/helpless';
import {
    type DefenseKind,
    MOMENTUM_SL_BONUS,
    OUTNUMBERING_BONUS,
} from '@/systems/wfrp/rules/combat/constants';
import { canonDefence } from '@/systems/wfrp/rules/combat/defence';
import { isOutnumbering } from '@/systems/wfrp/rules/combat/engagement';
import { sumOf } from '@/systems/wfrp/rules/combat/extension-types';
import { fateSpendsOn } from '@/systems/wfrp/rules/combat/fate';
import { hitLocation } from '@/systems/wfrp/rules/combat/location';
import {
    hasMomentum,
    withTalentMomentum,
} from '@/systems/wfrp/rules/combat/momentum';
import { mountedDodgeModes } from '@/systems/wfrp/rules/combat/mounted';
import { resolveOpposed } from '@/systems/wfrp/rules/combat/opposed';
import { participantChars } from '@/systems/wfrp/rules/combat/participant';
import {
    counterCritOf,
    detailsOf,
    heldOf,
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
import { feintDefence } from '@/systems/wfrp/rules/combat/resolve-attack/steps/feint';
import { resolveHelplessFor } from '@/systems/wfrp/rules/combat/resolve-attack/steps/helpless';
import { withReactionStrike } from '@/systems/wfrp/rules/combat/resolve-attack/steps/reaction-strike';
import { withRiposte } from '@/systems/wfrp/rules/combat/resolve-attack/steps/riposte';
import { offerTrade } from '@/systems/wfrp/rules/combat/resolve-attack/steps/trade-damage';
import {
    attackerTargetOf,
    parryTargetOf,
} from '@/systems/wfrp/rules/combat/resolve-attack/targets';
import { isBeaten } from '@/systems/wfrp/rules/combat/trade-markers';
import {
    canTrapBlade,
    TRAP_BLADE_COST,
    trapBladeResult,
} from '@/systems/wfrp/rules/combat/trap-blade';
import {
    againstMod,
    againstSl,
    cannotDefend,
    selfModes,
    selfSlMod,
    selfTestMod,
} from '@/systems/wfrp/rules/conditions/test-mod';
import {
    qualityImpaleCrit,
    qualityParry,
} from '@/systems/wfrp/rules/equipment/quality-effects';
import { wfrpExt } from '@/systems/wfrp/rules/extensions';
import { applyFortune } from '@/systems/wfrp/rules/percentile/fortune';
import { freeRerollOf } from '@/systems/wfrp/rules/percentile/free-reroll';
import { isSuccess } from '@/systems/wfrp/rules/percentile/psych-test';
import {
    DODGE_REF,
    mergeModes,
    wfrpTestBonus,
} from '@/systems/wfrp/rules/percentile/test-bonus';
import { ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';

type PresetRolls = { attacker?: number; defender?: number };

type CritOutcome = NonNullable<ReturnType<typeof counterCritOf>>;

interface MeleeContext {
    dodge: number;
    held: ReturnType<typeof heldOf>;
    personal: boolean;
    meleeAgainst: ReturnType<typeof againstSl>;
    spent: boolean;
    defence?: ReturnType<typeof canonDefence>;
    unopposed: boolean;
    canon: boolean;
}

interface MeleeOnce {
    roll: number;
    defenderRaw: number | undefined;
    resolved: ResolvedAttack;
    trap?: { crit: CritOutcome; parrySl: number };
}

function meleeContextOf(s: AttackSetup): MeleeContext {
    const { attacker, target, attack } = s.ctx;

    const d = participantChars(target);

    const held = heldOf(s.ctx);

    const personal = s.edition.momentumModel === 'participant';

    const canon = s.gear === 'canon';

    return {
        dodge: skillTarget(d, 'dodge')?.target ?? value(d, 'ag'),
        held,
        personal,
        meleeAgainst: againstSl(target, 'melee', s.edition),
        spent: personal ? hasMomentum(attacker) : held.attacker,
        defence: canon
            ? canonDefence(target, attack, s.edition, attacker)
            : undefined,
        unopposed:
            canon &&
            qualityParry(s.refs, s.gear) &&
            wfrpState(attacker).momentumAttack === true &&
            wfrpState(attacker).meleeHit === true,
        canon,
    };
}

function meleeTest(s: AttackSetup, m: MeleeContext, presetRolls: PresetRolls) {
    const { attacker, target, attack, participants, rng } = s.ctx;

    const { edition, attackMods, attackSl, canonMods } = s;

    const { personal, spent, held, defence } = m;

    const geo = { map: s.ctx.map, rules: s.ctx.rules };

    const parryBonus = wfrpTestBonus(participants, target.basicInfo.id, {
        skill: 'melee',
        ...(defence?.weapon && {
            spec: ATTACK_SLOT.read(defence.weapon.system)?.group,
        }),
        characteristic: 'ws',
        opponentId: attacker.basicInfo.id,
    }, geo);

    const dodgeBonus = wfrpTestBonus(
        participants,
        target.basicInfo.id,
        { ...DODGE_REF, opponentId: attacker.basicInfo.id },
        geo
    );

    const bonusSl = { parry: parryBonus.sl, dodge: dodgeBonus.sl };

    const slByKind = {
        parry: (defence?.sl.parry ?? 0) + bonusSl.parry,
        dodge: (defence?.sl.dodge ?? 0) + bonusSl.dodge,
    };

    const feint = feintDefence(s);

    const defenders: { kind: DefenseKind; target: number }[] = feint
        ? [feint]
        : [
              {
                  kind: 'parry',
                  target:
                      (defence?.parryTarget ??
                          parryTargetOf(target, edition)) +
                      selfTestMod(target, 'test', edition),
              },
              {
                  kind: 'dodge',
                  target: m.dodge + selfTestMod(target, 'test', edition),
              },
          ];

    return resolveOpposed({
        attackerTarget:
            attackerTargetOf(attacker, attack, edition, s.use?.target) +
            s.toHit +
            againstMod(target, 'melee', edition) +
            s.sizeHit +
            (!canonMods &&
            isOutnumbering(attacker, target, participants, s.ctx.map)
                ? OUTNUMBERING_BONUS
                : 0),
        defenderTargets: defenders.filter(
            (d) => !isBeaten(target) || d.kind === 'dodge'
        ),
        attackerSlOnSuccess: attackSl.onSuccess,
        attackerSlOnFail: attackSl.onFail,
        attackerSlMod:
            (spent && !personal ? MOMENTUM_SL_BONUS : 0) +
            s.slBonus +
            (attackMods?.sl ?? 0) +
            selfSlMod(attacker, edition) +
            m.meleeAgainst.sl,
        defenderSlMod:
            (held.defender && !personal ? MOMENTUM_SL_BONUS : 0) +
            selfSlMod(target, edition),
        ...((defence || bonusSl.parry || bonusSl.dodge) && {
            defenderSlByKind: slByKind,
        }),
        ...(m.unopposed && { unopposed: m.unopposed }),
        ...(personal && {
            attackerModes: {
                advantage: s.advantageDenied
                    ? 0
                    : (spent ? 1 : 0) +
                      s.fortuneAdvantage +
                      m.meleeAgainst.advantage +
                      (attackMods?.advantage ?? 0) +
                      (isBeaten(target) ? 1 : 0) +
                      sumOf(
                          wfrpExt(s.ctx.rules).combat?.meleeAdvantage,
                          s.ctx
                      ),
                disadvantage:
                    (selfModes(attacker, 'attack', edition).disadvantage ?? 0) +
                    (attackMods?.disadvantage ?? 0),
            },
            defenderModes: {
                parry: mergeModes(
                    { advantage: hasMomentum(target) ? 1 : 0 },
                    parryBonus.modes
                ),
                ...(canonMods
                    ? {
                          dodge: mergeModes(
                              mountedDodgeModes(target),
                              dodgeBonus.modes
                          ),
                      }
                    : { dodge: dodgeBonus.modes }),
            },
        }),
        edition,
        attackerForced: s.forced,
        defenderDoubles: edition.woundModel === 'critical',
        defenderHelpless: cannotDefend(target, edition),
        rng,
        presetRolls,
    });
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
                    offerTrade(s, negateByFate(ctx, settleTrap(s, result), edition))
                ),
                free
            ),
            fortune
        )
    );
}
