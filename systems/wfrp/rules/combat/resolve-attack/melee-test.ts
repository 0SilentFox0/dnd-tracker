import {
    skillTarget,
    value,
} from '@/systems/wfrp/rules/characteristics/derive';
import {
    type DefenseKind,
    MOMENTUM_SL_BONUS,
    OUTNUMBERING_BONUS,
} from '@/systems/wfrp/rules/combat/constants';
import { canonDefence } from '@/systems/wfrp/rules/combat/defence';
import { sumOf } from '@/systems/wfrp/rules/combat/extension-types';
import { isBeaten } from '@/systems/wfrp/rules/combat/maneuvers/trade-markers';
import { hasMomentum } from '@/systems/wfrp/rules/combat/momentum';
import { isOutnumbering } from '@/systems/wfrp/rules/combat/movement/engagement';
import { mountedDodgeModes } from '@/systems/wfrp/rules/combat/movement/mounted';
import { resolveOpposed } from '@/systems/wfrp/rules/combat/opposed';
import { participantChars } from '@/systems/wfrp/rules/combat/participant';
import { heldOf } from '@/systems/wfrp/rules/combat/resolve-attack/result';
import type { AttackSetup } from '@/systems/wfrp/rules/combat/resolve-attack/setup';
import { feintDefence } from '@/systems/wfrp/rules/combat/resolve-attack/steps/feint';
import {
    attackerTargetOf,
    parryTargetOf,
} from '@/systems/wfrp/rules/combat/resolve-attack/targets';
import {
    againstMod,
    againstSl,
    cannotDefend,
    selfModes,
    selfSlMod,
    selfTestMod,
} from '@/systems/wfrp/rules/conditions/test-mod';
import { qualityParry } from '@/systems/wfrp/rules/equipment/quality-effects';
import { wfrpExt } from '@/systems/wfrp/rules/extensions';
import {
    bonusSlOf,
    DODGE_REF,
    mergeModes,
    wfrpTestBonus,
} from '@/systems/wfrp/rules/percentile/test-bonus';
import { ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import { wfrpState } from '@/systems/wfrp/rules/state';

export type PresetRolls = { attacker?: number; defender?: number };

export interface MeleeContext {
    dodge: number;
    held: ReturnType<typeof heldOf>;
    personal: boolean;
    meleeAgainst: ReturnType<typeof againstSl>;
    spent: boolean;
    defence?: ReturnType<typeof canonDefence>;
    unopposed: boolean;
    canon: boolean;
}

export function meleeContextOf(s: AttackSetup): MeleeContext {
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

/** The defender's tests with their talent bonuses, feint included */
function defenceTests(s: AttackSetup, m: MeleeContext) {
    const { attacker, target, participants } = s.ctx;

    const { defence } = m;

    const geo = { map: s.ctx.map, rules: s.ctx.rules };

    const parryBonus = wfrpTestBonus(
        participants,
        target.basicInfo.id,
        {
            skill: 'melee',
            ...(defence?.weapon && {
                spec: ATTACK_SLOT.read(defence.weapon.system)?.group,
            }),
            characteristic: 'ws',
            opponentId: attacker.basicInfo.id,
            groups: ['inCombat'],
        },
        geo
    );

    const dodgeBonus = wfrpTestBonus(
        participants,
        target.basicInfo.id,
        {
            ...DODGE_REF,
            opponentId: attacker.basicInfo.id,
            groups: ['inCombat'],
        },
        geo
    );

    const feint = feintDefence(s);

    const intuitionBonus = feint
        ? wfrpTestBonus(
              participants,
              target.basicInfo.id,
              {
                  skill: 'intuition',
                  characteristic: 'i',
                  opponentId: attacker.basicInfo.id,
                  groups: ['inCombat'],
              },
              geo
          )
        : undefined;

    const bonusSl = {
        parry: bonusSlOf(parryBonus),
        dodge: bonusSlOf(dodgeBonus),
        intuition: intuitionBonus ? bonusSlOf(intuitionBonus) : 0,
    };

    const slByKind = {
        parry: (defence?.sl.parry ?? 0) + bonusSl.parry,
        dodge: (defence?.sl.dodge ?? 0) + bonusSl.dodge,
        intuition: bonusSl.intuition,
    };

    return {
        bonuses: {
            parry: parryBonus,
            dodge: dodgeBonus,
            intuition: intuitionBonus,
        },
        feint,
        bonusSl,
        slByKind,
    };
}

/** Advantage and disadvantage of both sides where momentum is each fighter's own */
function personalModes(
    s: AttackSetup,
    m: MeleeContext,
    bonuses: ReturnType<typeof defenceTests>['bonuses']
) {
    const { attacker, target } = s.ctx;

    const { edition, attackMods, canonMods } = s;

    const { dodge, parry, intuition } = bonuses;

    return {
        attackerModes: {
            advantage: s.advantageDenied
                ? 0
                : (m.spent ? 1 : 0) +
                  (s.testBonus.modes.advantage ?? 0) +
                  s.fortuneAdvantage +
                  m.meleeAgainst.advantage +
                  (attackMods?.advantage ?? 0) +
                  (isBeaten(target) ? 1 : 0) +
                  sumOf(wfrpExt(s.ctx.rules).combat?.meleeAdvantage, s.ctx),
            disadvantage:
                (selfModes(attacker, 'attack', edition).disadvantage ?? 0) +
                (s.testBonus.modes.disadvantage ?? 0) +
                (attackMods?.disadvantage ?? 0),
        },
        defenderModes: {
            ...(intuition && { intuition: intuition.modes }),
            parry: mergeModes(
                { advantage: hasMomentum(target) ? 1 : 0 },
                parry.modes
            ),
            dodge: canonMods
                ? mergeModes(mountedDodgeModes(target), dodge.modes)
                : dodge.modes,
        },
    };
}

export function meleeTest(
    s: AttackSetup,
    m: MeleeContext,
    presetRolls: PresetRolls
) {
    const { attacker, target, attack, participants, rng } = s.ctx;

    const { edition, attackMods, attackSl, canonMods } = s;

    const { personal, spent, held, defence } = m;

    const { bonuses, feint, bonusSl, slByKind } = defenceTests(s, m);

    const { parry: parryBonus, dodge: dodgeBonus } = bonuses;

    const intuitionBonus = bonuses.intuition;

    const defenders: { kind: DefenseKind; target: number }[] = feint
        ? [feint]
        : [
              {
                  kind: 'parry',
                  target:
                      (defence?.parryTarget ?? parryTargetOf(target, edition)) +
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
        attackerUnitsSl: s.testBonus.unitsSl,
        defenderUnitsSl: {
            parry: parryBonus.unitsSl,
            dodge: dodgeBonus.unitsSl,
            intuition: intuitionBonus?.unitsSl,
        },
        ...((defence ||
            bonusSl.parry ||
            bonusSl.dodge ||
            bonusSl.intuition) && {
            defenderSlByKind: slByKind,
        }),
        ...(m.unopposed && { unopposed: m.unopposed }),
        ...(personal && personalModes(s, m, bonuses)),
        edition,
        attackerForced: s.forced,
        defenderDoubles: edition.woundModel === 'critical',
        defenderHelpless: cannotDefend(target, edition),
        rng,
        presetRolls,
    });
}
