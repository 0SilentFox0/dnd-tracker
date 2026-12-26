'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import {
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneIntents,
    useBattleSceneStatus,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useEscape } from '@/lib/hooks/common';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import {
    type MovableZone,
    movableZonesOf,
    type ZoneMoveBy,
} from '@/lib/utils/battle/spell/zones/movable-zones';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle/grid';

export function useZoneMoveAim(
    caster: BattleParticipant,
    by: ZoneMoveBy,
    onStart: () => void
) {
    const {
        battle: { map, rules },
    } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const { pending } = useBattleSceneStatus();

    const {
        intents: { setMapAim },
    } = useBattleSceneIntents();

    const [aiming, setAiming] = useState<MovableZone | null>(null);

    const casterId = caster.basicInfo.id;

    const zones = useMemo(
        () => movableZonesOf(map, casterId, by),
        [map, casterId, by]
    );

    const { mutateAsync } = actions.zoneMove;

    const moveSensor = actions.sensorMove.mutateAsync;

    const size = cellFeetOf(rules) * 3;

    useEffect(() => {
        if (!aiming) return;

        setMapAim({
            template: { shape: 'cube', size },
            casterId,
            range: aiming.feet,
            onAim: (to: GridPoint) => {
                setAiming(null);

                const move = { to, ...(by === 'correction' && { free: true }) };

                void (aiming.kind === 'sensor'
                    ? moveSensor({ sensorId: aiming.id, ...move })
                    : mutateAsync({ zoneId: aiming.id, ...move })
                ).catch(() => {});
            },
        });

        return () => setMapAim(null);
    }, [aiming, by, casterId, size, setMapAim, mutateAsync, moveSensor]);

    useEscape(!!aiming, () => setAiming(null), {
        target: 'window',
        observe: true,
    });

    const start = useCallback(
        (zone: MovableZone) => {
            setAiming(zone);
            onStart();
        },
        [onStart]
    );

    return {
        zones,
        aiming,
        start,
        cancel: useCallback(() => setAiming(null), []),
        isPending: pending.has('zoneMove') || pending.has('sensorMove'),
    };
}
