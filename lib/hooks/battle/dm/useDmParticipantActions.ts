'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { BattleStatus } from '@/lib/constants/battle';
import {
    type UnitControlRow,
    useUnitControlPanel,
} from '@/lib/hooks/battle/dm/useUnitControlPanel';
import {
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useConfirm } from '@/lib/hooks/common';
import { hasAnyStandardCondition } from '@/lib/utils/battle/conditions';
import type { DmToolId } from '@/lib/utils/battle/dm-tools';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { PatchParticipantData } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';

/** What a module tool may change; each new field is allowed here by name */
export type SystemStatePatch = Required<
    Pick<PatchParticipantData, 'lairActive'>
>;

export interface DmParticipantActions {
    onSetHp: (p: BattleParticipant, hp: number) => void;
    onSetScale: (p: BattleParticipant, scaleId: string, value: number) => void;
    onTakeControl: (p: BattleParticipant | null) => void;
    onRemove: (p: BattleParticipant) => void;
    onToReserve?: (p: BattleParticipant) => void;
    onKill?: (p: BattleParticipant) => void;
    onConditions?: (p: BattleParticipant) => void;
    onSystemState?: (p: BattleParticipant, data: SystemStatePatch) => void;
    /** Opens the window of a module's tile */
    onToolDialog?: (p: BattleParticipant, toolId: DmToolId) => void;
    conditionsEnabled?: boolean;
    onDone?: () => void;
    unitControl?: UnitControlRow;
}

const participantIn = (
    order: readonly BattleParticipant[] | undefined,
    id: string | null | undefined
): BattleParticipant | null =>
    order?.find((p) => p.basicInfo.id === id) ?? null;

interface Options {
    onDone?: () => void;
}

export function useDmParticipantActions({ onDone }: Options = {}) {
    const { battle, dmControl } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const { pending } = useBattleSceneStatus();

    const t = useTranslations('battleDm.refresh');

    const confirm = useConfirm();

    const unitControl = useUnitControlPanel();

    const [conditionsId, setConditionsId] = useState<string | null>(null);

    const [openTool, setOpenTool] = useState<{
        toolId: DmToolId;
        participantId: string;
    } | null>(null);

    const isActive = battle.status === BattleStatus.ACTIVE;

    const [orderOpen, setOrderOpen] = useState(false);

    const tInit = useTranslations('battleDm.initiative');

    const rollInitiative = async () => {
        const ok = await confirm({
            title: tInit('confirmTitle'),
            description: tInit('confirmDescription'),
            confirmLabel: tInit('confirm'),
        });

        if (ok) actions.initiativeRoll.mutate({});
    };

    const refreshSources = async () => {
        const ok = await confirm({
            title: t('title'),
            description: t('description'),
            confirmLabel: t('confirm'),
        });

        if (ok) actions.refreshSources.mutate({});
    };

    const conditionsEnabled =
        (battle.rules
            ? (ruleSystemOf(battle.rules).conditionSet.enabled?.(
                  battle.rules
              ) ?? false)
            : false) ||
        !!(battle.rules && ruleSystemOf(battle.rules).conditions) ||
        (battle.initiativeOrder ?? []).some(hasAnyStandardCondition);

    const { mutate: updateParticipant } = actions.updateParticipant;

    const { set: control } = dmControl;

    const { row: unitRow } = unitControl;

    // the rows of the DM panel are memoised on it: it must not change with every battle delta
    const row = useMemo((): DmParticipantActions => {
        const update = (
            p: BattleParticipant,
            data:
                | { removeFromBattle: true }
                | { returnToReserve: true }
                | { kill: true }
                | SystemStatePatch
        ) => updateParticipant({ participantId: p.basicInfo.id, data });

        return {
            onSetHp: (p, currentHp) =>
                updateParticipant({
                    participantId: p.basicInfo.id,
                    data: { currentHp },
                }),
            onSetScale: (p, scaleId, value) =>
                updateParticipant({
                    participantId: p.basicInfo.id,
                    data: { scales: { [scaleId]: value } },
                }),
            onTakeControl: (p) => control(p?.basicInfo.id ?? null),
            onRemove: (p) => update(p, { removeFromBattle: true }),
            onToReserve: isActive
                ? (p) => update(p, { returnToReserve: true })
                : undefined,
            onConditions: isActive
                ? (p) => setConditionsId(p.basicInfo.id)
                : undefined,
            onSystemState: isActive ? update : undefined,
            onToolDialog: isActive
                ? (p, toolId) =>
                      setOpenTool({ toolId, participantId: p.basicInfo.id })
                : undefined,
            conditionsEnabled,
            onKill: isActive ? (p) => update(p, { kill: true }) : undefined,
            onDone,
            unitControl: unitRow,
        };
    }, [
        updateParticipant,
        control,
        isActive,
        conditionsEnabled,
        onDone,
        unitRow,
    ]);

    return {
        row,
        conditions: {
            target: participantIn(battle.initiativeOrder, conditionsId),
            standard: battle.rules
                ? ruleSystemOf(battle.rules).conditionSet
                : { keys: [], labelKey: (key: string) => key },
            custom:
                battle.rules &&
                ruleSystemOf(battle.rules).conditionSet.custom?.(battle.rules),
            close: () => setConditionsId(null),
            submit: actions.conditions.mutate,
            isPending: pending.has('conditions'),
        },
        systemConditions: {
            submit: actions.systemCondition.mutate,
            isPending: pending.has('systemCondition'),
        },
        toolDialog: {
            toolId: openTool?.toolId ?? null,
            target: participantIn(
                battle.initiativeOrder,
                openTool?.participantId
            ),
            close: () => setOpenTool(null),
        },
        initiative: {
            roll: rollInitiative,
            isRolling: pending.has('initiativeRoll'),
            orderTarget: orderOpen ? battle.initiativeOrder : null,
            openOrder: () => setOrderOpen(true),
            closeOrder: () => setOrderOpen(false),
            submitOrder: (order: string[]) =>
                actions.initiativeReorder.mutate({ order }),
            isReordering: pending.has('initiativeReorder'),
        },
        refreshSources: {
            run: refreshSources,
            isPending: pending.has('refreshSources'),
        },
        randomUnits: unitControl.random,
    };
}
