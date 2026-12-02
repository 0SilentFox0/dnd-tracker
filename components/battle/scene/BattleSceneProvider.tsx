'use client';

import type { ReactNode } from 'react';

import { ModeSceneProvider } from '@/components/battle/modes';
import { TooltipProvider } from '@/components/ui/tooltip';
import type { BattleSceneValue } from '@/lib/hooks/battle';
import {
    BattleSceneContexts,
    ParticipantFacesContext,
    useParticipantFacesValue,
} from '@/lib/hooks/battle';

const NO_ORDER: BattleSceneValue['battle']['initiativeOrder'] = [];

export function BattleSceneProvider({
    value,
    children,
}: {
    value: BattleSceneValue;
    children: ReactNode;
}) {
    const faces = useParticipantFacesValue(
        value.battle.initiativeOrder ?? NO_ORDER
    );

    return (
        <BattleSceneContexts value={value}>
            <ParticipantFacesContext.Provider value={faces}>
                <TooltipProvider delayDuration={200}>
                    <ModeSceneProvider>{children}</ModeSceneProvider>
                </TooltipProvider>
            </ParticipantFacesContext.Provider>
        </BattleSceneContexts>
    );
}
