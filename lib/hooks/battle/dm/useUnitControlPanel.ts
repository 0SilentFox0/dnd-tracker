'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import {
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import {
    allyOwners,
    controlledByDm,
    freeUnits,
    isAssignableUnit,
    ownerHeroNames,
} from '@/lib/utils/battle/participant/control/unit-control';
import type { BattleParticipant } from '@/types/battle';

export interface UnitControlRow {
    options: { value: string; label: string }[];
    isAssignable: (p: BattleParticipant) => boolean;
    valueOf: (p: BattleParticipant) => string;
    assign: (p: BattleParticipant, controlledBy: string) => void;
}

export function useUnitControlPanel() {
    const t = useTranslations('battle.unitControl');

    const { battle, viewer } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const { pending } = useBattleSceneStatus();

    const order = battle.initiativeOrder;

    const dmIds = viewer.isDM ? (viewer.dmUserIds ?? viewer.userId) : null;

    const { options, canRandomize } = useMemo(() => {
        const owners = dmIds ? allyOwners(order, dmIds) : [];

        return {
            options: [
                { value: CONTROLLED_BY_DM, label: t('dm') },
                ...owners.map((o) => ({
                    value: o,
                    label: ownerHeroNames(order, o),
                })),
            ],
            canRandomize:
                owners.length > 0 && freeUnits(order, dmIds).length > 0,
        };
    }, [order, dmIds, t]);

    const { mutate } = actions.unitControl;

    const isPending = pending.has('unitControl');

    // the order changes with every delta, the options seldom do
    const optionsKey = JSON.stringify(options);

    const row = useMemo(
        (): UnitControlRow => ({
            options: JSON.parse(optionsKey),
            isAssignable: (p) => viewer.isDM && isAssignableUnit(p),
            valueOf: (p) =>
                controlledByDm(p, dmIds)
                    ? CONTROLLED_BY_DM
                    : p.basicInfo.controlledBy,
            assign: (p, controlledBy) =>
                mutate({
                    mode: 'assign',
                    participantId: p.basicInfo.id,
                    controlledBy,
                }),
        }),
        [optionsKey, viewer.isDM, dmIds, mutate]
    );

    return {
        random: {
            can: canRandomize,
            run: () => mutate({ mode: 'random' }),
            isPending,
        },
        row,
    };
}
