import {
    DM_TOOLS,
    type DmBlockId,
    type DmToolDef,
    type DmToolId,
    type DmToolsMode,
} from './catalog';

export interface DmToolUsageInput {
    hasFog: boolean;
    hasEdges: boolean;
    hasSpellZones: boolean;
    hasBarrier: boolean;
    hasLegendary: boolean;
    moduleTools: readonly DmToolId[];
    reserveCount: number;
    hasControlled: boolean;
    hasMotion: boolean;
    hasMoveColor: boolean;
    modeActive: boolean;
}

const EDGE_TOOLS: DmToolId[] = [
    'edgeWall',
    'edgeBars',
    'edgeErase',
    'edgeBreak',
    'edgeRestore',
];

export function toolsInUse(input: DmToolUsageInput): ReadonlySet<DmToolId> {
    const used = new Set<DmToolId>();

    if (input.hasFog) used.add('fog');

    if (input.hasEdges) EDGE_TOOLS.forEach((id) => used.add(id));

    if (input.hasSpellZones) used.add('eraseZone');

    if (input.hasBarrier) used.add('barrier');

    if (input.hasLegendary) used.add('pLegendary');

    input.moduleTools.forEach((id) => used.add(id));

    if (input.reserveCount > 0) used.add('reserve');

    if (input.hasControlled) used.add('pControl');

    if (input.hasMotion) used.add('motion');

    if (input.hasMoveColor) used.add('moveColor');

    if (input.modeActive) used.add('modeTools');

    return used;
}

export function visibleTools(
    block: DmBlockId,
    mode: DmToolsMode,
    inUse: ReadonlySet<DmToolId>
): DmToolDef[] {
    return DM_TOOLS.filter(
        (tool) =>
            tool.block === block &&
            (mode === 'advanced' ||
                tool.tier === 'simple' ||
                inUse.has(tool.id))
    );
}
