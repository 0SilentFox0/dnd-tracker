import type { ReactNode } from 'react';

import {
    BattleSceneActionsContext,
    BattleSceneChromeContext,
    BattleSceneDataContext,
    BattleSceneIntentsContext,
    BattleSceneStatusContext,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useBattleSceneChromeValue } from '@/lib/hooks/battle/scene/context/useBattleSceneChromeValue';
import { useBattleSceneDataValue } from '@/lib/hooks/battle/scene/context/useBattleSceneDataValue';
import {
    useBattleSceneActionsValue,
    useBattleSceneIntentsValue,
    useBattleSceneStatusValue,
} from '@/lib/hooks/battle/scene/context/useBattleSceneSlices';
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

    const status = useBattleSceneStatusValue(value);

    const chrome = useBattleSceneChromeValue(value);

    return (
        <BattleSceneDataContext.Provider value={data}>
            <BattleSceneIntentsContext.Provider value={intents}>
                <BattleSceneActionsContext.Provider value={actions}>
                    <BattleSceneStatusContext.Provider value={status}>
                        <BattleSceneChromeContext.Provider value={chrome}>
                            {children}
                        </BattleSceneChromeContext.Provider>
                    </BattleSceneStatusContext.Provider>
                </BattleSceneActionsContext.Provider>
            </BattleSceneIntentsContext.Provider>
        </BattleSceneDataContext.Provider>
    );
}
