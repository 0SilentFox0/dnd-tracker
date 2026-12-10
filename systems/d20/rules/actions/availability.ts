import { breakFreeTargets } from './break-free';
import { escapableEffect } from './grapple';
import type { CoreActionKey } from './keys';
import { CORE_ACTION_REGISTRY } from './registry';
import { tooBigToHold } from './size-limit';
import { stanchTargets } from './stanch';
import { studiableZones, studyEffects } from './study';

import type { CunningActionKey } from '@/lib/utils/abilities/schema/kinds';
import { actionReason } from '@/lib/utils/battle/actions/reasons';
import type {
    CoreActionAvailability,
    CoreActionDef,
} from '@/lib/utils/battle/actions/types';
import { hasPoolAttack } from '@/lib/utils/battle/attack/attacks-left';
import { isAdjacentInPlay } from '@/lib/utils/battle/grid/adjacency';
import { baseMovement, remainingMovement } from '@/lib/utils/battle/grid/path';
import { findFlags, hasCondition, isActive, isAttackable, isHostile, type Ruleset, withSelf } from '@/lib/utils/battle/kit';
import { canInteract } from '@/lib/utils/battle/participant/off-map';
import { restrictedActionBlock } from '@/lib/utils/battle/participant/restricted-actions';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

const STAND_UP_COST_DIVISOR = 2;

const CUNNING_ACTIONS: readonly CoreActionKey[] = ['dash', 'disengage', 'hide'];

export function coreActionCost(
    key: CoreActionKey,
    actor: BattleParticipant,
    participants: BattleParticipant[]
): CoreActionDef['cost'] {
    const { cost } = CORE_ACTION_REGISTRY[key];

    return cost === 'action' &&
        CUNNING_ACTIONS.includes(key) &&
        findFlags(
            withSelf(participants, actor),
            actor.basicInfo.id,
            'cunningAction'
        ).some((f) => !f.actions || f.actions.includes(key as CunningActionKey))
        ? 'bonusAction'
        : cost;
}

export const isAttackAction = (key: CoreActionKey) =>
    key === 'grapple' || key === 'shove';

export const standUpCost = (p: BattleParticipant, rules: Ruleset) =>
    Math.ceil(baseMovement(p, rules) / STAND_UP_COST_DIVISOR);

export function canStandUp(p: BattleParticipant, rules: Ruleset): boolean {
    return (
        hasCondition(p, 'prone') &&
        baseMovement(p, rules) > 0 &&
        remainingMovement(p, rules) >= standUpCost(p, rules)
    );
}

export const actionSaveEffects = (p: BattleParticipant) =>
    p.battleData.activeEffects.filter((e) => e.saveEnds?.by === 'action');

export const boundByAllyHelp = (p: BattleParticipant) =>
    p.battleData.activeEffects.some((e) => e.endsOn?.includes('allyHelp'));

function reachableTargets(
    key: CoreActionKey,
    actor: BattleParticipant,
    participants: BattleParticipant[],
    map: BattleMapConfig | null | undefined
): BattleParticipant[] {
    const target = CORE_ACTION_REGISTRY[key].target;

    if (target === 'none') return [];

    if (target === 'breakable')
        return breakFreeTargets(actor, participants, map);

    if (target === 'stanchable') return stanchTargets(actor, participants, map);

    const sideOk = (p: BattleParticipant) =>
        target === 'allyAdjacent'
            ? !isHostile(map, actor, p) && isActive(p)
            : isHostile(map, actor, p) && isAttackable(p);

    return participants.filter(
        (p) =>
            p.basicInfo.id !== actor.basicInfo.id &&
            !p.battleData.reserved &&
            sideOk(p) &&
            canInteract(actor, p) &&
            isAdjacentInPlay(map, actor, p)
    );
}

export function coreActionTargets(
    key: CoreActionKey,
    actor: BattleParticipant,
    participants: BattleParticipant[],
    map: BattleMapConfig | null | undefined
): BattleParticipant[] {
    const targets = reachableTargets(key, actor, participants, map);

    return key === 'freeAlly' ? targets.filter(boundByAllyHelp) : targets;
}

export function validateCoreAction(
    key: CoreActionKey,
    actor: BattleParticipant,
    participants: BattleParticipant[],
    map: BattleMapConfig | null | undefined,
    rules: Ruleset,
    targetId?: string
): LogLine | null {
    const { target } = CORE_ACTION_REGISTRY[key];

    if (key === 'standUp') {
        if (!hasCondition(actor, 'prone')) return actionReason('notProne');

        if (baseMovement(actor, rules) <= 0)
            return actionReason('standSpeedZero');

        if (!canStandUp(actor, rules)) return actionReason('standNoMovement');
    }

    if (key === 'escape' && !escapableEffect(actor))
        return actionReason('notGrappled');

    if (key === 'saveAgain' && !actionSaveEffects(actor).length)
        return actionReason('noActionSave');

    if (
        key === 'study' &&
        !studiableZones(map, actor, rules).length &&
        !studyEffects(actor).length
    )
        return actionReason('noIllusion');

    if (target === 'none') return null;

    const targets = reachableTargets(key, actor, participants, map);

    if (
        targetId === undefined
            ? !(key === 'freeAlly'
                  ? targets.some(boundByAllyHelp)
                  : targets.length)
            : !targets.some((t) => t.basicInfo.id === targetId)
    )
        return actionReason(
            target === 'breakable'
                ? 'noRestraint'
                : target === 'stanchable'
                  ? 'noWound'
                  : target === 'allyAdjacent'
                    ? 'noAdjacentAlly'
                    : 'noAdjacentEnemy'
        );

    if (key === 'freeAlly' && targetId !== undefined) {
        const ally = targets.find((p) => p.basicInfo.id === targetId);

        if (ally && !boundByAllyHelp(ally)) return actionReason('noBoundAlly');
    }

    if (isAttackAction(key) && targetId !== undefined) {
        const held = targets.find((t) => t.basicInfo.id === targetId);

        if (held && tooBigToHold(actor, held))
            return actionReason('targetTooBig');
    }

    return null;
}

export function coreActionAvailability(
    key: CoreActionKey,
    actor: BattleParticipant,
    participants: BattleParticipant[],
    map: BattleMapConfig | null | undefined,
    rules: Ruleset
): CoreActionAvailability {
    const cost = coreActionCost(key, actor, participants);

    if (cost === 'bonusAction' && actor.actionFlags.hasUsedBonusAction)
        return { ok: false, reason: actionReason('bonusUsed') };

    if (
        cost === 'action' &&
        actor.actionFlags.hasUsedAction &&
        !(isAttackAction(key) && hasPoolAttack(actor))
    )
        return { ok: false, reason: actionReason('actionUsed') };

    const restricted =
        cost === 'action'
            ? restrictedActionBlock(
                  actor,
                  isAttackAction(key) ? 'attack1' : key
              )
            : null;

    if (restricted) return { ok: false, reason: restricted };

    const reason = validateCoreAction(key, actor, participants, map, rules);

    return reason ? { ok: false, reason } : { ok: true };
}
