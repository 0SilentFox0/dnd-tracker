import {
    isAdjacentOnMap,
    missileBlockedBy,
    textRef,
} from '@/lib/utils/battle/kit';
import type { ResolvedAttack } from '@/lib/utils/rules/systems/types';
import {
    skillTarget,
    value,
} from '@/systems/wfrp/rules/characteristics/derive';
import { isHelpless } from '@/systems/wfrp/rules/combat/attack-mods/helpless';
import { fateSpendsOn } from '@/systems/wfrp/rules/combat/crit/fate';
import { defensiveSl } from '@/systems/wfrp/rules/combat/defensive';
import { mountedDodgeModes } from '@/systems/wfrp/rules/combat/movement/mounted';
import { resolveOpposed } from '@/systems/wfrp/rules/combat/opposed';
import { participantChars } from '@/systems/wfrp/rules/combat/participant';
import {
    detailsOf,
    negateByFate,
    toResult,
} from '@/systems/wfrp/rules/combat/resolve-attack/result';
import {
    type AttackSetup,
    markFortune,
    markFree,
} from '@/systems/wfrp/rules/combat/resolve-attack/setup';
import { withBlackpowder } from '@/systems/wfrp/rules/combat/resolve-attack/steps/blackpowder';
import { breathOf } from '@/systems/wfrp/rules/combat/resolve-attack/steps/breath';
import { resolveHelplessFor } from '@/systems/wfrp/rules/combat/resolve-attack/steps/helpless';
import {
    attackerTargetOf,
    groupLabelOf,
    parryTargetOf,
    wfrpAbortedRoll,
} from '@/systems/wfrp/rules/combat/resolve-attack/targets';
import {
    rangeContext,
    rangedOpposition,
} from '@/systems/wfrp/rules/combat/weapons/range-band';
import {
    againstMod,
    cannotDefend,
    selfModes,
    selfSlMod,
    selfTestMod,
} from '@/systems/wfrp/rules/conditions/test-mod';
import { qualityImpaleCrit } from '@/systems/wfrp/rules/equipment/quality-effects';
import { resolvePercentileTest } from '@/systems/wfrp/rules/percentile';
import { resolveModeSources } from '@/systems/wfrp/rules/percentile/advantage';
import { DIFFICULTY_SL } from '@/systems/wfrp/rules/percentile/difficulty';
import { applyFortune } from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { freeRerollOf } from '@/systems/wfrp/rules/percentile/fortune/free-reroll';
import { isSuccess } from '@/systems/wfrp/rules/percentile/psych-test';
import {
    bonusSlOf,
    DODGE_REF,
    mergeModes,
    wfrpTestBonus,
} from '@/systems/wfrp/rules/percentile/test-bonus';
import { ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import { BREATH_DEFAULT_BS } from '@/systems/wfrp/rules/traits/constants';

type Range = ReturnType<typeof rangeContext>;

type Opposition = ReturnType<typeof rangedOpposition>;

interface RangedShot {
    target: number;
    sl: number;
    blind: ReturnType<typeof selfModes>;
    mode: ReturnType<typeof resolveModeSources>;
}

interface RangedOnce {
    roll: number;
    defenderRaw: number | undefined;
    result: ResolvedAttack;
}

const aborted = (
    s: AttackSetup,
    line: ReturnType<typeof textRef>
): ResolvedAttack => ({
    isHit: false,
    defenseValue: 0,
    lines: [line],
    attackRoll: wfrpAbortedRoll(s.ctx),
});

function oppositionOf(s: AttackSetup, range: Range): Opposition {
    const { attacker, target } = s.ctx;

    if (!s.canonMods || !range) return [];

    const rangedDefence = skillTarget(participantChars(target), 'dodge');

    return rangedOpposition({
        band: range.band,
        engaged: isAdjacentOnMap(s.ctx.map, attacker, target),
        helpless: false,
        dodgeAlways: !!breathOf(s.ctx),
        targets: {
            dodge:
                (rangedDefence?.target ??
                    value(participantChars(target), 'ag')) +
                selfTestMod(target, 'test', s.edition),
            parry:
                parryTargetOf(target, s.edition) +
                selfTestMod(target, 'test', s.edition),
        },
    });
}

const deniedAt = (s: AttackSetup): boolean =>
    s.advantageDenied &&
    isAdjacentOnMap(s.ctx.map, s.ctx.attacker, s.ctx.target);

const attackerModesOf = (
    s: AttackSetup,
    blind: ReturnType<typeof selfModes>
) => ({
    advantage: deniedAt(s)
        ? 0
        : s.fortuneAdvantage +
          (s.attackMods?.advantage ?? 0) +
          (s.testBonus.modes.advantage ?? 0),
    disadvantage:
        (blind.disadvantage ?? 0) +
        (s.attackMods?.disadvantage ?? 0) +
        (s.testBonus.modes.disadvantage ?? 0),
});

function shotOf(s: AttackSetup): RangedShot {
    const { attacker, target, attack } = s.ctx;

    const groupTarget =
        s.use?.target ??
        (breathOf(s.ctx) && value(participantChars(attacker), 'bs') <= 0
            ? BREATH_DEFAULT_BS
            : undefined);

    const blind = selfModes(attacker, 'attack', s.edition);

    return {
        blind,
        mode: resolveModeSources(attackerModesOf(s, blind)),
        target:
            attackerTargetOf(attacker, attack, s.edition, groupTarget) +
            againstMod(target, 'ranged', s.edition) +
            s.toHit +
            s.sizeHit,
        sl:
            Math.min(DIFFICULTY_SL.challenging, s.use?.slCap ?? 0) +
            s.slBonus +
            (s.attackMods?.sl ?? 0) +
            selfSlMod(attacker, s.edition),
    };
}

function rangedOpposed(
    s: AttackSetup,
    shot: RangedShot,
    opposition: Opposition,
    presetRoll?: number,
    presetDefender?: number
): RangedOnce {
    const { target, rng } = s.ctx;

    const { edition, canonMods, attackSl } = s;

    const parryBonus = wfrpTestBonus(
        s.ctx.participants,
        target.basicInfo.id,
        {
            skill: 'melee',
            characteristic: 'ws',
            opponentId: s.ctx.attacker.basicInfo.id,
            groups: ['inCombat'],
        },
        { map: s.ctx.map, rules: s.ctx.rules }
    );

    const dodgeBonus = wfrpTestBonus(
        s.ctx.participants,
        target.basicInfo.id,
        {
            ...DODGE_REF,
            opponentId: s.ctx.attacker.basicInfo.id,
            groups: ['inCombat'],
        },
        { map: s.ctx.map, rules: s.ctx.rules }
    );

    const o = resolveOpposed({
        attackerTarget: shot.target,
        defenderTargets: opposition,
        attackerSlMod: shot.sl,
        attackerSlOnSuccess: attackSl.onSuccess,
        attackerSlOnFail: attackSl.onFail,
        defenderSlMod: selfSlMod(target, edition),
        ...(canonMods && {
            defenderSlByKind: {
                parry: defensiveSl(target).parry + bonusSlOf(parryBonus),
                dodge: defensiveSl(target).dodge + bonusSlOf(dodgeBonus),
            },
            defenderModes: {
                parry: parryBonus.modes,
                dodge: mergeModes(mountedDodgeModes(target), dodgeBonus.modes),
            },
        }),
        attackerUnitsSl: s.testBonus.unitsSl,
        defenderUnitsSl: {
            parry: parryBonus.unitsSl,
            dodge: dodgeBonus.unitsSl,
        },
        attackerModes: attackerModesOf(s, shot.blind),
        edition,
        attackerForced: s.forced,
        defenderDoubles: edition.woundModel === 'critical',
        defenderHelpless: cannotDefend(target, edition),
        rng,
        presetRolls: { attacker: presetRoll, defender: presetDefender },
    });

    const hit = o.isHit && !s.fumbled(o.attacker.roll);

    return {
        roll: o.attacker.roll,
        defenderRaw: o.defender.rawRoll,
        result: toResult(
            s.ctx,
            detailsOf(
                o.attacker,
                o.netSl,
                {
                    ...s.locationOf(hit),
                    ...s.modsDetail,
                    ...(s.dangerous(
                        o.attacker.roll,
                        isSuccess(o.attacker.outcome)
                    ) && { fumble: true as const }),
                    defender: {
                        kind: o.defender.kind,
                        roll: o.defender.roll,
                        sl: o.defender.sl,
                        target: o.defender.target,
                    },
                    opposed: true,
                },
                s.split,
                s.fumbles
            ),
            hit,
            { spent: false, gainedBy: null },
            undefined,
            hit &&
                isSuccess(o.attacker.outcome) &&
                qualityImpaleCrit(s.refs, o.attacker.roll, s.gear)
        ),
    };
}

function rangedUnopposed(
    s: AttackSetup,
    shot: RangedShot,
    presetRoll?: number
): RangedOnce {
    const { edition, attackSl } = s;

    const test = resolvePercentileTest({
        target: shot.target,
        slModifier: shot.sl + shot.mode.slMod,
        mode: shot.mode.mode,
        doubles: true,
        slModel: edition.slModel,
        rng: s.ctx.rng,
        presetRoll,
        forced: s.forced,
        unitsSl: s.testBonus.unitsSl,
    });

    const isHit =
        (test.outcome === 'success' || test.outcome === 'critical') &&
        !s.fumbled(test.roll);

    const passed = isSuccess(test.outcome);

    return {
        roll: test.roll,
        defenderRaw: undefined,
        result: toResult(
            s.ctx,
            detailsOf(
                test,
                test.sl +
                    (isHit ? attackSl.onSuccess : passed ? 0 : attackSl.onFail),
                {
                    ...s.locationOf(isHit),
                    ...s.modsDetail,
                    ...(s.dangerous(test.roll, passed) && {
                        fumble: true as const,
                    }),
                },
                s.split,
                s.fumbles
            ),
            isHit,
            { spent: false, gainedBy: null },
            undefined,
            isHit &&
                isSuccess(test.outcome) &&
                qualityImpaleCrit(s.refs, test.roll, s.gear)
        ),
    };
}

export function resolveRanged(s: AttackSetup): ResolvedAttack {
    const { ctx, edition, use, canonMods } = s;

    const { attacker, target, attack, manualRoll } = ctx;

    if (use?.forbidden)
        return aborted(
            s,
            textRef('battleWfrp.log.groupForbidden', {
                name: attacker.basicInfo.name,
                group: groupLabelOf(ATTACK_SLOT.read(attack.system)?.group),
            })
        );

    const range = canonMods ? rangeContext(ctx) : null;

    if (range && range.band === null)
        return aborted(
            s,
            textRef('battleWfrp.log.outOfRange', {
                name: attacker.basicInfo.name,
                target: target.basicInfo.name,
            })
        );

    if (
        missileBlockedBy(
            ctx.map,
            attacker,
            target,
            ATTACK_SLOT.read(attack.system)?.group
        )
    )
        return aborted(
            s,
            textRef('battleWfrp.log.missileBlocked', {
                name: attacker.basicInfo.name,
                target: target.basicInfo.name,
            })
        );

    if (canonMods && isHelpless(target) && range?.band === 'pointBlank')
        return resolveHelplessFor(s);

    const opposition = oppositionOf(s, range);

    const shot = shotOf(s);

    const once = (presetRoll?: number, presetDefender?: number) =>
        opposition.length > 0
            ? rangedOpposed(s, shot, opposition, presetRoll, presetDefender)
            : rangedUnopposed(s, shot, presetRoll);

    const { result, fortune, free } = applyFortune<RangedOnce>(
        (preset, first) => once(preset, first?.defenderRaw),
        s.fortuneInput,
        (r) => r.result.isHit,
        manualRoll,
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
            markFree(s, negateByFate(ctx, result.result, edition), free),
            fortune
        )
    );
}
