'use client';

import { useMemo } from 'react';

import { ToolTile } from './ToolTile';

import { useSystemBattleUi } from '@/components/battle/use-system-battle-ui';
import type { ParticipantTool } from '@/components/systems';
import { BattleStatus } from '@/lib/constants/battle';
import {
    type DmParticipantActions,
    useBattleSceneData,
} from '@/lib/hooks/battle';
import { participantToolsOf } from '@/lib/utils/battle/dm-tools';
import type { BattleParticipant } from '@/types/battle';

const NO_TOOLS: readonly ParticipantTool[] = [];

export function useModuleTools(
    participant: BattleParticipant
): readonly ParticipantTool[] {
    const { battle } = useBattleSceneData();

    const { participantTools = NO_TOOLS } = useSystemBattleUi();

    const active = battle.status === BattleStatus.ACTIVE;

    return useMemo(
        () =>
            active
                ? participantToolsOf(participantTools, participant)
                : NO_TOOLS,
        [active, participantTools, participant]
    );
}

interface ModuleToolsProps {
    tools: readonly ParticipantTool[];
    participant: BattleParticipant;
    handlers: DmParticipantActions;
}

export function ModuleTools({
    tools,
    participant,
    handlers,
}: ModuleToolsProps) {
    return tools.map((tool) => (
        <ToolTile
            key={tool.id}
            tool={tool.id}
            icon={tool.icon}
            compact
            active={tool.active?.(participant)}
            onClick={() =>
                tool.Dialog
                    ? handlers.onToolDialog?.(participant, tool.id)
                    : tool.onClick(participant, handlers)
            }
        />
    ));
}
