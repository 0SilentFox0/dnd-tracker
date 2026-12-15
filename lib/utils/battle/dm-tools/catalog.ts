export type DmBlockId = 'battle' | 'party' | 'map' | 'atmosphere' | 'sound';

export type DmToolsMode = 'simple' | 'advanced';

export type DmToolId =
    | 'rollInitiative'
    | 'completeBattle'
    | 'reorderInitiative'
    | 'buffEnemies'
    | 'debuffEnemies'
    | 'resetBattle'
    | 'battlePlan'
    | 'battlePlanPending'
    | 'addParticipant'
    | 'castSpell'
    | 'randomUnits'
    | 'refreshSources'
    | 'reserve'
    | 'pHp'
    | 'pConditions'
    | 'pKill'
    | 'pRemove'
    | 'pControl'
    | 'pLegendary'
    | 'pLair'
    | 'pToReserve'
    | 'place'
    | 'wall'
    | 'difficult'
    | 'hazard'
    | 'erase'
    | 'barrier'
    | 'eraseZone'
    | 'edgeWall'
    | 'edgeBars'
    | 'edgeErase'
    | 'edgeBreak'
    | 'edgeRestore'
    | 'fog'
    | 'background'
    | 'updateMap'
    | 'motion'
    | 'moveColor'
    | 'modeTools'
    | 'weather'
    | 'light'
    | 'playerView'
    | 'fx'
    | 'followTurn';

export interface DmToolDef {
    id: DmToolId;
    block: DmBlockId;
    tier: DmToolsMode;
    hotkey?: string;
}

const def = (
    block: DmBlockId,
    tier: DmToolsMode,
    ids: DmToolId[]
): DmToolDef[] => ids.map((id) => ({ id, block, tier }));

export const DM_TOOLS: readonly DmToolDef[] = [
    ...def('battle', 'simple', [
        'rollInitiative',
        'completeBattle',
        'battlePlan',
        'battlePlanPending',
    ]),
    ...def('battle', 'advanced', [
        'reorderInitiative',
        'buffEnemies',
        'debuffEnemies',
        'resetBattle',
    ]),
    ...def('party', 'simple', [
        'addParticipant',
        'pHp',
        'pConditions',
        'pKill',
        'pRemove',
    ]),
    ...def('party', 'advanced', [
        'castSpell',
        'randomUnits',
        'refreshSources',
        'reserve',
        'pControl',
        'pLegendary',
        'pLair',
        'pToReserve',
    ]),
    ...def('map', 'simple', [
        'place',
        'wall',
        'difficult',
        'hazard',
        'erase',
        'weather',
        'light',
    ]),
    ...def('map', 'advanced', [
        'barrier',
        'eraseZone',
        'edgeWall',
        'edgeBars',
        'edgeErase',
        'edgeBreak',
        'edgeRestore',
        'fog',
        'background',
        'updateMap',
        'motion',
        'moveColor',
        'modeTools',
    ]),
    ...def('atmosphere', 'simple', ['playerView']),
    ...def('atmosphere', 'advanced', ['fx', 'followTurn']),
].map((tool) => (tool.id === 'playerView' ? { ...tool, hotkey: 'P' } : tool));
