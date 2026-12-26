import { useMemo } from 'react';

import { useFreshChecks } from '@/lib/hooks/battle/fx/useFreshChecks';
import { useModeView } from '@/lib/hooks/battle/modes/useModeView';
import { useBattleSceneData } from '@/lib/hooks/battle/scene/context/useBattleScene';
import type { SystemDice, SystemFx } from '@/lib/utils/battle/fx';
import { checkThrow } from '@/lib/utils/battle/fx/check-dice';

const NONE: SystemDice[] = [];

export function useSystemDice(fx?: SystemFx): SystemDice[] {
    const { visible } = useModeView();

    const { battle } = useBattleSceneData();

    const { currentRound, currentTurnIndex, initiativeOrder } = battle;

    const { system } = battle;

    const checks = useFreshChecks();

    const fromSystems = useMemo(() => {
        const sources = fx?.dice;

        if (!sources?.length) return NONE;

        const event = {
            round: currentRound,
            turnIndex: currentTurnIndex,
            participants: initiativeOrder,
            scene: { system },
            visible,
        };

        return sources.flatMap((source) => source(event) ?? []);
    }, [
        fx,
        system,
        currentRound,
        currentTurnIndex,
        initiativeOrder,
        visible,
    ]);

    if (checks.length === 0) return fromSystems;

    return [
        ...fromSystems,
        ...checks.flatMap(
            (c) => checkThrow(c.participant.basicInfo.id, c.check) ?? []
        ),
    ];
}
