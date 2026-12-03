import { textRef } from '@/lib/i18n/text-ref';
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
import { isAdjacentAttack } from '@/lib/utils/battle/grid/adjacent-attack';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { footprintDistance } from '@/lib/utils/battle/grid/geometry';
import { cellsOf, isOnMap } from '@/lib/utils/battle/grid/occupancy';
import * as reachCheck from '@/lib/utils/battle/grid/reach-check';
import { isObscured } from '@/lib/utils/battle/grid/terrain';
import { uniqueLines } from '@/lib/utils/battle/log/lines';
import { creatureTypeIn } from '@/lib/utils/battle/participant/creature-type';
import {
    ARMOR_PENALTY_LABEL,
    armorPenalty,
    armorPenaltyAffects,
    isWeaponProficient,
} from '@/lib/utils/battle/proficiency';
import { suppressionFilter } from '@/lib/utils/battle/spell/suppress';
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
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

/** The system-dependent inputs of an attack roll, passed in so this module never reads the registry (a d20 system file imports it). */
export interface AttackMathSystem {
    abilityOf(
        p: BattleParticipant,
        attack: BattleAttack,
        participants?: BattleParticipant[]
    ): AttackAbilityResult;
    proficiencyBonus(p: BattleParticipant): number;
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
        (isWeaponProficient(attacker, attack)
            ? sys.proficiencyBonus(attacker)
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

    const grid = gridOf(opts.map);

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

    const senses = (
        viewer: BattleParticipant,
        other: BattleParticipant | undefined,
        blindOnly = false
    ) => {
        if (!other || !isOnMap(viewer) || !isOnMap(other)) return false;

        const feet =
            footprintDistance(
                cellsOf(viewer, grid),
                cellsOf(other, grid),
                grid
            ) * cellFeetOf(opts.rules);

        return collectModifiers(ps, viewer.basicInfo.id, {
            flag: 'sense',
        }).flags.some(
            (f) =>
                f.flag === 'sense' &&
                (f.sense === 'blindsight' ||
                    (!blindOnly && f.sense === 'truesight')) &&
                f.range >= feet
        );
    };

    const onlyGrappledBy = (other: BattleParticipant | undefined) => {
        const grapplers = conditionSourceIds(attacker, 'grappled');

        return (
            !!other &&
            grapplers.length > 0 &&
            grapplers.every((gid) => gid === other.basicInfo.id)
        );
    };

    const attackerSees = senses(attacker, target);

    const attackerBlindSees = senses(attacker, target, true);

    const targetSees = !!target && senses(target, attacker);

    const proneDefense = target
        ? labels(
              flagEntries(target.basicInfo.id, 'proneDefense', opts.targetExtra)
          )
        : [];

    const adjacent =
        !!target &&
        proneDefense.length > 0 &&
        isAdjacentAttack(attacker, target, attack, opts.map);

    const frightenedLabels = attacker.battleData.activeEffects
        .filter(
            (e) =>
                e.effects.some((m) => m.type === 'frightened') &&
                ps.some(
                    (p) =>
                        isActive(p) &&
                        (e.source
                            ? p.basicInfo.id === e.source.participantId &&
                              seesFrightSource(opts.map, attacker, p)
                            : p.basicInfo.side !== attacker.basicInfo.side)
                )
        )
        .map(effectName);

    const attackerBlind = isObscured(opts.map, attacker) && !attackerSees;

    const targetBlind = !!target && isObscured(opts.map, target) && !targetSees;

    const rerollToken = ruleSystemOf(opts.rules).combat.rerollToken;

    const advantage = [
        ...labels(
            flagEntries(id, 'advantage', opts.extra).filter(
                (e) =>
                    !(targetSees && e.condition === 'invisible') &&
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
                    !(e.condition === 'grappled' && onlyGrappledBy(target))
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
                          !(attackerSees && e.condition === 'invisible')
                  )
              )
            : []),
        ...(adjacent ? [] : proneDefense),
        ...frightenedLabels,
        ...(attackerBlind ? [OBSCURED_ATTACKER_LABEL] : []),
        ...(armorPenalty(attacker) && armorPenaltyAffects(abilityKey())
            ? [ARMOR_PENALTY_LABEL]
            : []),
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
