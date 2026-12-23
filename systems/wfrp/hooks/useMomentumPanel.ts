'use client';

import { AttackType } from '@/lib/constants/battle';
import {
    isSystemActionPending,
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
    useInFog,
} from '@/lib/hooks/battle';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import {
    aimOp,
    defensiveOp,
    disengageOp,
    fleeOp,
    grappleOp,
    momentumOp,
    movementOp,
    talentActionOp,
} from '@/systems/wfrp/api/battle';
import type { DefensiveSkill } from '@/systems/wfrp/rules/combat/defensive';
import {
    drilledCovers,
    drilledNeighbours,
} from '@/systems/wfrp/rules/combat/drilled';
import {
    engagedFoes,
    engagementJournal,
    isSurrounded,
} from '@/systems/wfrp/rules/combat/engagement';
import {
    hasMomentum,
    type SecondAttackBlocker,
    secondAttackBlocker,
} from '@/systems/wfrp/rules/combat/momentum';
import { isInFighting } from '@/systems/wfrp/rules/combat/trade-markers';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { wfrpState } from '@/systems/wfrp/rules/state';
import { hasTalent } from '@/systems/wfrp/rules/traits/talents';
import type { BattleParticipant } from '@/types/battle';

type Choice = 'damage' | 'entangle' | 'free';

interface Target {
    id: string;
    name: string;
}

export interface MomentumPanel {
    holds: boolean;
    drilledFree: boolean;
    blocker: SecondAttackBlocker | null;
    allies: Target[];
    isPending: boolean;
    can: {
        disengage: boolean;
        run: boolean;
        sprint: boolean;
        charge: boolean;
        aim: boolean;
        defend: boolean;
        flee: boolean;
        grapple: boolean;
        drilled: boolean;
        distract: boolean;
        inFight: boolean;
        leaveFight: boolean;
    };
    targets: {
        charge: Target[];
        aim: Target[];
        distract: Target[];
        inFight: Target[];
    };
    act: {
        disengage(roll?: number): void;
        run(): void;
        sprint(roll?: number): void;
        charge(targetId: string): void;
        aim(targetId: string): void;
        defend(skill: DefensiveSkill): void;
        flee(): void;
        grapple(choice: Choice, roll?: number): void;
        secondAttack(): void;
        leadership(allyId: string, roll?: number): void;
        drilled(): void;
        distract(targetId: string): void;
        inFight(targetId: string): void;
        leaveFight(): void;
    };
}

const serverRoll = (roll?: number) =>
    roll === undefined ? { serverRoll: true as const } : { roll };

function momentumActions(
    send: ReturnType<
        typeof useBattleSceneActions
    >['actions']['system']['mutate'],
    participantId: string,
    drilledIds: string[]
): MomentumPanel['act'] {
    return {
        disengage: (roll) =>
            send(disengageOp({ participantId, ...serverRoll(roll) })),
        run: () => send(movementOp({ kind: 'run', participantId })),
        sprint: (roll) =>
            send(
                movementOp({
                    kind: 'sprint',
                    participantId,
                    ...serverRoll(roll),
                })
            ),
        charge: (targetId) =>
            send(movementOp({ kind: 'charge', participantId, targetId })),
        aim: (targetId) => send(aimOp({ participantId, targetId })),
        defend: (skill) => send(defensiveOp({ participantId, skill })),
        flee: () => send(fleeOp(participantId)),
        grapple: (choice, roll) =>
            send(grappleOp({ participantId, choice, ...serverRoll(roll) })),
        distract: (targetId) =>
            send(
                talentActionOp({
                    participantId,
                    targetId,
                    talent: 'distract',
                    serverRoll: true,
                })
            ),
        inFight: (targetId) =>
            send(
                talentActionOp({
                    participantId,
                    targetId,
                    talent: 'inFighter',
                    serverRoll: true,
                })
            ),
        leaveFight: () =>
            send(momentumOp({ mode: 'leaveInFighting', participantId })),
        drilled: () =>
            send(
                momentumOp({
                    mode: 'drilled',
                    participantId,
                    allyIds: drilledIds,
                })
            ),
        secondAttack: () =>
            send(momentumOp({ mode: 'secondAttack', participantId })),
        leadership: (allyId, roll) =>
            send(
                momentumOp({
                    mode: 'leadership',
                    participantId,
                    allyId,
                    ...serverRoll(roll),
                })
            ),
    };
}

/** Null unless it is the hero's turn in an edition that keeps Momentum per participant and something is available. */
export function useMomentumPanel(
    hero: BattleParticipant
): MomentumPanel | null {
    const { battle, turn } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const status = useBattleSceneStatus();

    const inFog = useInFog(hero);

    if (
        editionOf(battle.rules).momentumModel !== 'participant' ||
        turn.current?.basicInfo.id !== hero.basicInfo.id
    )
        return null;

    const participantId = hero.basicInfo.id;

    const holds = hasMomentum(hero);

    const foes = engagedFoes(
        hero,
        battle.initiativeOrder,
        battle.map,
        engagementJournal(battle.rules)
    );

    const drilledFree = drilledCovers(
        hero,
        foes,
        battle.initiativeOrder,
        battle.map,
        battle.rules
    );

    const drilledIds =
        holds && hasTalent(hero, 'drilled')
            ? drilledNeighbours(hero, battle.initiativeOrder, battle.map).map(
                  (a) => a.basicInfo.id
              )
            : [];

    const canDisengage =
        foes.length > 0 &&
        !isSurrounded(foes) &&
        (holds || drilledFree || !hero.actionFlags.hasUsedAction);

    const freeMove = !wfrpState(hero).moveMode;

    const canSprint = freeMove && !hero.actionFlags.hasUsedAction;

    const canCharge =
        freeMove &&
        foes.length === 0 &&
        !hero.battleData.movementUsed &&
        !hero.actionFlags.hasUsedAction;

    const canAim =
        editionOf(battle.rules).actionsModel === 'canon' &&
        !hero.actionFlags.hasUsedAction &&
        (hero.battleData.attacks ?? []).some(
            (a) => attackKindOf(a.type) === AttackType.RANGED
        );

    const canon = editionOf(battle.rules).actionsModel === 'canon';

    const canDefend = canon && !hero.actionFlags.hasUsedAction;

    const canFlee = canon && freeMove && foes.length > 0;

    const canGrapple =
        canon &&
        !hero.actionFlags.hasUsedAction &&
        wfrpState(hero).grapple !== undefined;

    const canDistract =
        canon &&
        freeMove &&
        hasTalent(hero, 'distract') &&
        !hero.battleData.movementUsed;

    const canInFight =
        canon &&
        hasTalent(hero, 'inFighter') &&
        foes.length > 0 &&
        !hero.actionFlags.hasUsedAction;

    if (
        !holds &&
        !canDisengage &&
        !freeMove &&
        !canAim &&
        !canDefend &&
        !canGrapple
    )
        return null;

    const side = hero.basicInfo.side;

    const foesList = (): Target[] =>
        battle.initiativeOrder
            .filter(
                (p) => p.basicInfo.side !== side && isActive(p) && !inFog(p)
            )
            .map((p) => ({ id: p.basicInfo.id, name: p.basicInfo.name }));

    return {
        holds,
        drilledFree: canDisengage && drilledFree,
        blocker: secondAttackBlocker(hero, battle.rules),
        allies: battle.initiativeOrder
            .filter(
                (p) =>
                    p.basicInfo.id !== participantId &&
                    p.basicInfo.side === side &&
                    isActive(p)
            )
            .map((p) => ({ id: p.basicInfo.id, name: p.basicInfo.name })),
        isPending: [
            'momentum',
            'disengage',
            'aim',
            'defensive',
            'flee',
            'grapple',
            'movement',
            'talent-action',
        ].some((kind) => isSystemActionPending(status, kind)),
        can: {
            disengage: canDisengage,
            run: freeMove,
            sprint: canSprint,
            charge: canCharge,
            aim: canAim,
            defend: canDefend,
            flee: canFlee,
            grapple: canGrapple,
            drilled: drilledIds.length > 0,
            distract: canDistract,
            inFight: canInFight,
            leaveFight: holds && isInFighting(hero),
        },
        targets: {
            charge: canCharge ? foesList() : [],
            aim: canAim ? foesList() : [],
            distract: canDistract ? foesList() : [],
            inFight: canInFight
                ? foes
                      .filter((f) => !inFog(f))
                      .map((f) => ({
                          id: f.basicInfo.id,
                          name: f.basicInfo.name,
                      }))
                : [],
        },
        act: momentumActions(actions.system.mutate, participantId, drilledIds),
    };
}
