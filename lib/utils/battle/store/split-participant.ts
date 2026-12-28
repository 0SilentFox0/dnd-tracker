import { readJoinableSnapshot } from './snapshot-schema';
import { hashJson } from './stable-json';
import type {
    ParticipantSnapshot,
    ParticipantState,
    StoredParticipant,
} from './types';

import {
    moduleColumnsOf,
    slotWithColumns,
} from '@/lib/utils/rules/systems/columns/participant-columns';
import type { BattleParticipant } from '@/types/battle';

function omit<T extends object, K extends keyof T>(
    obj: T,
    keys: K[]
): Omit<T, K> {
    return Object.fromEntries(
        Object.entries(obj).filter(([k]) => !keys.includes(k as K))
    ) as Omit<T, K>;
}

// every history row has the state of everybody, so there an absent one means "none then"; the heavy snapshot of a
// row may come from a later turn
const TURN_FLOW = [
    'pendingChecks',
    'settledChecks',
    'turnResume',
    'turnPausedAt',
    'extraTurnRound',
    'mechanicsTurnRound',
    'regenRound',
    'strikeBacks',
    'lastCheck',
] as const satisfies ReadonlyArray<keyof BattleParticipant['battleData']>;

function turnFlowOf(source: object): Partial<ParticipantState> {
    return Object.fromEntries(
        TURN_FLOW.flatMap((key) => {
            const value = (source as Partial<ParticipantState>)[key];

            return value === undefined ? [] : [[key, value]];
        })
    );
}

function splitSlots(
    stored: BattleParticipant['spellcasting']['spellSlots'] | undefined
) {
    const spellSlotsCurrent: Record<string, number> = {};

    const spellSlotsMax: Record<string, { max: number; level?: number }> = {};

    for (const [level, slot] of Object.entries(stored ?? {})) {
        spellSlotsCurrent[level] = slot.current;
        spellSlotsMax[level] = {
            max: slot.max,
            ...(slot.level !== undefined && { level: slot.level }),
        };
    }

    return { current: spellSlotsCurrent, max: spellSlotsMax };
}

export function splitParticipant(
    p: BattleParticipant,
    place: { orderIndex: number; isPending: boolean }
): StoredParticipant {
    const { id, sourceType, sourceId, side, controlledBy, ...basicWithBattle } =
        p.basicInfo;

    const basicRest = omit(basicWithBattle, ['battleId']);

    const { initiative, ...abilitiesRest } = p.abilities;

    const { currentHp, tempHp, maxHp, status, ...combatRest } = p.combatStats;

    const {
        activeEffects,
        abilityUsage,
        pendingExtraActions,
        actionBudget,
        forcedAction,
        restrictedActions,
        position,
        movementUsed,
        turnStartPosition,
        returnedThisTurn,
        airborne,
        hazardHitRound,
        zoneHits,
        pendingHits,
        dying,
        dormant,
        facing,
        escaped,
        mazeWakeRound,
        ingredientStock,
        ammo,
        reload,
        system,
        scales,
        ...battleDataWithScoped
    } = p.battleData;

    const battleDataRest = omit(
        battleDataWithScoped as typeof battleDataWithScoped & {
            pendingScopedArtifactBonuses?: unknown;
        },
        ['pendingScopedArtifactBonuses', ...TURN_FLOW]
    );

    const slots = splitSlots(p.spellcasting.spellSlots);

    const snapshot: ParticipantSnapshot = {
        basicInfo: basicRest,
        abilities: abilitiesRest,
        combatStats: combatRest,
        spellcasting: { ...p.spellcasting, spellSlots: slots.max },
        battleData: battleDataRest,
    };

    const state: ParticipantState = {
        activeEffects: activeEffects ?? [],
        abilityUsage,
        pendingExtraActions,
        ...(actionBudget !== undefined && { actionBudget }),
        ...(forcedAction !== undefined && { forcedAction }),
        ...(restrictedActions !== undefined && { restrictedActions }),
        ...(position !== undefined && { position }),
        ...(movementUsed !== undefined && { movementUsed }),
        ...(turnStartPosition !== undefined && { turnStartPosition }),
        ...(returnedThisTurn !== undefined && { returnedThisTurn }),
        ...(airborne !== undefined && { airborne }),
        ...(hazardHitRound !== undefined && { hazardHitRound }),
        ...(zoneHits !== undefined && { zoneHits }),
        ...(pendingHits !== undefined && { pendingHits }),
        ...(dying !== undefined && { dying }),
        ...(dormant !== undefined && { dormant }),
        ...(facing !== undefined && { facing }),
        ...(escaped !== undefined && { escaped }),
        ...(mazeWakeRound !== undefined && { mazeWakeRound }),
        ...(ingredientStock !== undefined && { ingredientStock }),
        ...(ammo !== undefined && { ammo }),
        ...(reload !== undefined && { reload }),
        ...(system !== undefined && { system }),
        ...turnFlowOf(p.battleData),
        ...(scales !== undefined && { scales }),
        spellSlotsCurrent: slots.current,
    };

    return {
        columns: {
            id,
            sourceType,
            sourceId,
            side,
            controlledBy,
            orderIndex: place.orderIndex,
            isPending: place.isPending,
            extraTurnOf: null,
            currentHp: Math.round(currentHp),
            tempHp: Math.round(tempHp),
            maxHp: Math.round(maxHp),
            ...moduleColumnsOf(system),
            status,
            initiative: Math.round(initiative),
            hasUsedAction: p.actionFlags.hasUsedAction,
            hasUsedBonusAction: p.actionFlags.hasUsedBonusAction,
            hasUsedReaction: p.actionFlags.hasUsedReaction,
            hasExtraTurn: p.actionFlags.hasExtraTurn,
        },
        snapshot,
        state,
        snapshotHash: hashJson(snapshot),
    };
}

export function joinParticipant(
    stored: StoredParticipant,
    battleId: string
): BattleParticipant {
    const { columns: c, state } = stored;

    const s = readJoinableSnapshot(stored.snapshot);

    const system = slotWithColumns(state.system, c);

    const spellSlots: Record<
        string,
        { max: number; current: number; level?: number }
    > = {};

    for (const [level, slot] of Object.entries(
        s.spellcasting.spellSlots ?? {}
    )) {
        spellSlots[level] = {
            max: slot.max,
            current: state.spellSlotsCurrent[level] ?? slot.max,
            ...(slot.level !== undefined && { level: slot.level }),
        };
    }

    return {
        basicInfo: {
            ...s.basicInfo,
            id: c.id,
            battleId,
            sourceId: c.sourceId,
            sourceType: c.sourceType,
            side: c.side,
            controlledBy: c.controlledBy,
        },
        abilities: { ...s.abilities, initiative: c.initiative },
        combatStats: {
            ...s.combatStats,
            currentHp: c.currentHp,
            tempHp: c.tempHp,
            maxHp: c.maxHp,
            status: c.status,
        },
        spellcasting: { ...s.spellcasting, spellSlots },
        battleData: {
            ...omit(s.battleData, [...TURN_FLOW]),
            activeEffects: state.activeEffects,
            ...(state.abilityUsage !== undefined && {
                abilityUsage: state.abilityUsage,
            }),
            ...(state.pendingExtraActions !== undefined && {
                pendingExtraActions: state.pendingExtraActions,
            }),
            ...(state.actionBudget !== undefined && {
                actionBudget: state.actionBudget,
            }),
            ...(state.forcedAction !== undefined && {
                forcedAction: state.forcedAction,
            }),
            ...(state.restrictedActions !== undefined && {
                restrictedActions: state.restrictedActions,
            }),
            ...(state.position !== undefined && { position: state.position }),
            ...(state.movementUsed !== undefined && {
                movementUsed: state.movementUsed,
            }),
            ...(state.turnStartPosition !== undefined && {
                turnStartPosition: state.turnStartPosition,
            }),
            ...(state.returnedThisTurn !== undefined && {
                returnedThisTurn: state.returnedThisTurn,
            }),
            ...(state.airborne !== undefined && { airborne: state.airborne }),
            ...(state.hazardHitRound !== undefined && {
                hazardHitRound: state.hazardHitRound,
            }),
            ...(state.zoneHits !== undefined && { zoneHits: state.zoneHits }),
            ...(state.pendingHits !== undefined && {
                pendingHits: state.pendingHits,
            }),
            ...(state.dying !== undefined && { dying: state.dying }),
            ...(state.dormant !== undefined && { dormant: state.dormant }),
            ...(state.facing !== undefined && { facing: state.facing }),
            ...(state.escaped !== undefined && { escaped: state.escaped }),
            ...(state.mazeWakeRound !== undefined && {
                mazeWakeRound: state.mazeWakeRound,
            }),
            ...(state.ingredientStock !== undefined && {
                ingredientStock: state.ingredientStock,
            }),
            ...(state.ammo !== undefined && { ammo: state.ammo }),
            ...(state.reload !== undefined && { reload: state.reload }),
            ...turnFlowOf(state),
            // an older row kept them in the snapshot, which the spread above already reads
            ...(state.scales !== undefined && { scales: state.scales }),
            ...(system !== undefined && { system }),
        },
        actionFlags: {
            hasUsedAction: c.hasUsedAction,
            hasUsedBonusAction: c.hasUsedBonusAction,
            hasUsedReaction: c.hasUsedReaction,
            hasExtraTurn: c.hasExtraTurn,
        },
    } as BattleParticipant;
}
