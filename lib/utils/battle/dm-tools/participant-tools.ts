import { DM_TOOLS, type DmToolId } from './catalog';

import type { BattleParticipant } from '@/types/battle';

/** What the core reads of a module's participant tile; the slot itself is `SystemUi.battle.participantTools` */
export interface ParticipantToolRef {
    id: DmToolId;
    visible(p: BattleParticipant): boolean;
    needs?: DmToolId;
}

const ORDER = new Map(DM_TOOLS.map((tool, i) => [tool.id, i]));

const orderOf = ({ id }: ParticipantToolRef) => ORDER.get(id) ?? ORDER.size;

/** The tiles of one participant in catalog order: the visible ones and the ones they need */
export function participantToolsOf<T extends ParticipantToolRef>(
    tools: readonly T[],
    p: BattleParticipant
): T[] {
    const ids = new Set(
        tools
            .filter((tool) => tool.visible(p))
            .flatMap(({ id, needs }) => (needs ? [id, needs] : [id]))
    );

    return tools
        .filter((tool) => ids.has(tool.id))
        .sort((a, b) => orderOf(a) - orderOf(b));
}
