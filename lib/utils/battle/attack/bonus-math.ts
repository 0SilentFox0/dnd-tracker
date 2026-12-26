import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    collectModifiers,
    type DiceBonus,
} from '@/lib/utils/abilities/engine/core/collect-modifiers';
import {
    findParticipant,
    isActive,
    withSelf,
} from '@/lib/utils/abilities/engine/core/participants';
import type { FlagEffect } from '@/lib/utils/abilities/schema';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { effectName } from '@/lib/utils/battle/common/terms';
import { seesFrightSource } from '@/lib/utils/battle/conditions/frightened';
import { conditionSourceIds } from '@/lib/utils/battle/conditions/query';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { isAdjacentAttack } from '@/lib/utils/battle/grid/reach/adjacent-attack';
import * as reachCheck from '@/lib/utils/battle/grid/reach/reach-check';
import { uniqueLines } from '@/lib/utils/battle/log/lines';
import { creatureTypeIn } from '@/lib/utils/battle/participant/creature-type';
import type { RuleSystemProficiency } from '@/lib/utils/battle/saves/types';
import { suppressionFilter } from '@/lib/utils/battle/spell/suppress';
import { sightEnvOf } from '@/lib/utils/battle/vision/light-sources';
import {
    hasSenseOf,
    isRevealed,
    seesInvisible,
    sightBlocked,
} from '@/lib/utils/battle/vision/sight';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type {
    AttackAbilityResult,
    ReachRules,
} from '@/lib/utils/rules/systems/types';
import type {
    ActiveEffect,
    BattleAttack,
    BattleParticipant,
} from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

/** The system-dependent inputs of an attack roll, passed in so this module never reads the registry (a d20 system file imports it). */
export interface AttackMathSystem {
    abilityOf(
        p: BattleParticipant,
        attack: BattleAttack,
        participants?: BattleParticipant[]
    ): AttackAbilityResult;
    training: RuleSystemProficiency;
    reach: ReachRules | undefined;
}

export type RollMode = 'advantage' | 'disadvantage' | 'normal';

type EffectFilter = (effect: ActiveEffect) => boolean;

export type RollModeReasons = { advantage: LogLine[]; disadvantage: LogLine[] };

export type SourceOpts = {
    rules: Ruleset;
    extra?: StaticEffect[];
    targetId?: string;
    targetExtra?: StaticEffect[];
    map?: BattleMapConfig | null;
    inspiration?: boolean;
};

export function attackBonusOf(
    sys: AttackMathSystem,
    attacker: BattleParticipant,
    attack: BattleAttack,
    participants: BattleParticipant[] = [attacker],
    extra?: StaticEffect[],
    suppressed?: EffectFilter
): number {
    const statModifier = sys.abilityOf(attacker, attack).roll;

    const base =
        (attack.attackBonus || 0) +
        statModifier +
        ((sys.training.trains?.(attacker, attack) ?? true)
            ? sys.training.bonus(attacker)
            : 0);

    return (
        base +
        collectModifiers(
            withSelf(participants, attacker),
            attacker.basicInfo.id,
            { stat: 'attackBonus', attackKind: attackKindOf(attack.type) },
            extra,
            { suppressed }
        ).flat
    );
}

export const attackDiceOf = (
    attacker: BattleParticipant,
    attack: BattleAttack,
    participants: BattleParticipant[] = [attacker],
    extra?: StaticEffect[],
    suppressed?: EffectFilter
): DiceBonus[] =>
    collectModifiers(
        withSelf(participants, attacker),
        attacker.basicInfo.id,
        { stat: 'attackBonus', attackKind: attackKindOf(attack.type) },
        extra,
        { suppressed }
    ).rolls;

const OBSCURED_ATTACKER_LABEL = textRef('battleLog.rollMode.obscuredAttacker');

const OBSCURED_TARGET_LABEL = textRef('battleLog.rollMode.obscuredTarget');

const labels = (entries: { label: LogLine }[]) => entries.map((e) => e.label);

/** Fear hinders while its source, or any foe for a sourceless one, is in sight */
function frightenedLabelsOf(
    attacker: BattleParticipant,
    ps: BattleParticipant[],
    env: ReturnType<typeof sightEnvOf>,
    map: SourceOpts['map']
) {
    return attacker.battleData.activeEffects
        .filter(
            (e) =>
                e.effects.some((m) => m.type === 'frightened') &&
                ps.some(
                    (p) =>
                        isActive(p) &&
                        (e.source
                            ? p.basicInfo.id === e.source.participantId &&
                              seesFrightSource(map, attacker, p, ps, env)
                            : p.basicInfo.side !== attacker.basicInfo.side)
                )
        )
        .map(effectName);
}

export function rollModeReasonsOf(
    sys: AttackMathSystem,
    attacker: BattleParticipant,
    attack: BattleAttack,
    participants: BattleParticipant[],
    opts: SourceOpts
): RollModeReasons {
    const kind = attackKindOf(attack.type);

    const ps = withSelf(participants, attacker);

    const id = attacker.basicInfo.id;

    const abilityKey = () => sys.abilityOf(attacker, attack).key;

    const flagEntries = (
        pid: string,
        flag:
            | 'advantage'
            | 'disadvantage'
            | 'advantageForAttackers'
            | 'disadvantageForAttackers'
            | 'proneDefense',
        extra?: StaticEffect[]
    ) => {
        const subject = ps.find((p) => p.basicInfo.id === pid);

        return collectModifiers(ps, pid, { flag }, extra, {
            suppressed:
                subject &&
                suppressionFilter(
                    { map: opts.map, participants: ps, rules: opts.rules },
                    subject
                ),
        }).entries;
    };

    const forAttacker = (e: { flag?: FlagEffect }) => {
        const types =
            e.flag && 'vsCreatureTypes' in e.flag
                ? e.flag.vsCreatureTypes
                : undefined;

        return !types || creatureTypeIn(types, attacker.abilities.creatureType);
    };

    const target = opts.targetId
        ? findParticipant(ps, opts.targetId)
        : undefined;

    const onlyGrappledBy = (other: BattleParticipant | undefined) => {
        const grapplers = conditionSourceIds(attacker, 'grappled');

        return (
            !!other &&
            grapplers.length > 0 &&
            grapplers.every((gid) => gid === other.basicInfo.id)
        );
    };

    const env = sightEnvOf(opts.map, ps, cellFeetOf(opts.rules));

    const attackerBlindSees = hasSenseOf(env, attacker, target, ['blindsight']);

    const attackerSeesInvisible = seesInvisible(env, attacker, target);

    const targetSeesInvisible =
        !!target && seesInvisible(env, target, attacker);

    const attackerRevealed = isRevealed(ps, attacker, target);

    const targetRevealed = isRevealed(ps, target, attacker);

    const proneDefense = target
        ? labels(
              flagEntries(target.basicInfo.id, 'proneDefense', opts.targetExtra)
          )
        : [];

    const adjacent =
        !!target &&
        proneDefense.length > 0 &&
        isAdjacentAttack(attacker, target, attack, opts.map);

    const frightenedLabels = frightenedLabelsOf(attacker, ps, env, opts.map);

    const attackerBlind = sightBlocked(env, attacker, target, attacker);

    const targetBlind = !!target && sightBlocked(env, target, attacker, target);

    const rerollToken = ruleSystemOf(opts.rules).combat.rerollToken;

    const advantage = [
        ...labels(
            flagEntries(id, 'advantage', opts.extra).filter(
                (e) =>
                    !(
                        (targetSeesInvisible || attackerRevealed) &&
                        e.condition === 'invisible'
                    ) &&
                    e.flag?.flag === 'advantage' &&
                    (e.flag.attackKind === 'all' ||
                        e.flag.attackKind === kind) &&
                    (!e.flag.attackAbility ||
                        e.flag.attackAbility === abilityKey()) &&
                    (!e.flag.againstId || e.flag.againstId === opts.targetId)
            )
        ),
        ...(opts.targetId
            ? labels(
                  flagEntries(
                      opts.targetId,
                      'advantageForAttackers',
                      opts.targetExtra
                  ).filter(forAttacker)
              )
            : []),
        ...(adjacent ? proneDefense : []),
        ...(targetBlind ? [OBSCURED_TARGET_LABEL] : []),
        ...(opts.inspiration && rerollToken ? [rerollToken.label] : []),
    ];

    const disadvantage = [
        ...labels(
            flagEntries(id, 'disadvantage', opts.extra).filter(
                (e) =>
                    !(attackerBlindSees && e.condition === 'blinded') &&
                    !(e.condition === 'grappled' && onlyGrappledBy(target)) &&
                    !(
                        e.flag?.flag === 'disadvantage' &&
                        e.flag.attackAbility &&
                        e.flag.attackAbility !== abilityKey()
                    )
            )
        ),
        ...(opts.targetId
            ? labels(
                  flagEntries(
                      opts.targetId,
                      'disadvantageForAttackers',
                      opts.targetExtra
                  ).filter(
                      (e) =>
                          forAttacker(e) &&
                          !(
                              (attackerSeesInvisible || targetRevealed) &&
                              e.condition === 'invisible'
                          )
                  )
              )
            : []),
        ...(adjacent ? [] : proneDefense),
        ...frightenedLabels,
        ...(attackerBlind ? [OBSCURED_ATTACKER_LABEL] : []),
        ...[sys.training.armorHindrance?.(attacker, abilityKey) ?? []].flat(),
        ...(target
            ? reachCheck.rangeDisadvantageReasons(
                  opts.map,
                  ps,
                  attacker,
                  attack,
                  target,
                  opts.rules,
                  sys.reach
              )
            : []),
    ];

    return {
        advantage: uniqueLines(advantage),
        disadvantage: uniqueLines(disadvantage),
    };
}

export function forcedRollMode(r: RollModeReasons): {
    mode: RollMode;
    forced: boolean;
} {
    const adv = r.advantage.length > 0;

    const dis = r.disadvantage.length > 0;

    return {
        mode: adv === dis ? 'normal' : adv ? 'advantage' : 'disadvantage',
        forced: adv || dis,
    };
}
