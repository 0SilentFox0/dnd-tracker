'use client';

import { ToolTile } from './ToolTile';

import { useSystemBattleUi } from '@/components/battle/use-system-battle-ui';
import type { ParticipantTool } from '@/components/systems';
import { BattleStatus } from '@/lib/constants/battle';
import {
    type DmParticipantActions,
    useBattleSceneData,
} from '@/lib/hooks/battle';
import type { BattleParticipant } from '@/types/battle';

const NO_TOOLS: readonly ParticipantTool[] = [];

export function useModuleTools(
    participant: BattleParticipant
): readonly ParticipantTool[] {
    const { battle } = useBattleSceneData();

    const { participantTools = NO_TOOLS } = useSystemBattleUi();

    return battle.status === BattleStatus.ACTIVE
        ? participantTools.filter((tool) => tool.visible(participant))
        : NO_TOOLS;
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
            onClick={() => tool.onClick(participant, handlers)}
        />
    ));
}
