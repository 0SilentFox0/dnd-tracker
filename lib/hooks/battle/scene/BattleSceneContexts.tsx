import type { ReactNode } from 'react';

import {
    BattleSceneActionsContext,
    BattleSceneContext,
    BattleSceneDataContext,
    BattleSceneIntentsContext,
} from '@/lib/hooks/battle/scene/useBattleScene';
import { useBattleSceneDataValue } from '@/lib/hooks/battle/scene/useBattleSceneDataValue';
import {
    useBattleSceneActionsValue,
    useBattleSceneIntentsValue,
} from '@/lib/hooks/battle/scene/useBattleSceneSlices';
import type { BattleSceneValue } from '@/lib/hooks/battle/types';

export function BattleSceneContexts({
    value,
    children,
}: {
    value: BattleSceneValue;
    children: ReactNode;
}) {
    const data = useBattleSceneDataValue(value);

    const intents = useBattleSceneIntentsValue(value);

    const actions = useBattleSceneActionsValue(value);

    return (
        <BattleSceneDataContext.Provider value={data}>
            <BattleSceneIntentsContext.Provider value={intents}>
                <BattleSceneActionsContext.Provider value={actions}>
                    <BattleSceneContext.Provider value={value}>
                        {children}
                    </BattleSceneContext.Provider>
                </BattleSceneActionsContext.Provider>
            </BattleSceneIntentsContext.Provider>
        </BattleSceneDataContext.Provider>
    );
}
