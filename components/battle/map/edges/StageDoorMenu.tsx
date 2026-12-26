'use client';

import { DoorMenu } from './DoorMenu';

import type { MapDoorsTool } from '@/lib/hooks/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

interface StageDoorMenuProps
    extends Pick<Parameters<typeof DoorMenu>[0], 'grid' | 'layout'> {
    doors: BattleMapConfig['doors'];
    tool?: MapDoorsTool | null;
}

/** The menu of the door the DM has picked, if it is still there */
export function StageDoorMenu({ doors, tool, ...place }: StageDoorMenuProps) {
    const door = tool?.menu ? doors?.[tool.menu] : undefined;

    if (!tool?.menu || !door) return null;

    return <DoorMenu {...place} edge={tool.menu} door={door} tool={tool} />;
}
