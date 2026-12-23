import { describe, expect, it } from 'vitest';

import {
    DM_TOOLS,
    type DmBlockId,
    type DmToolId,
    type DmToolUsageInput,
    toolsInUse,
    visibleTools,
} from '..';

const NONE: DmToolUsageInput = {
    hasFog: false,
    hasEdges: false,
    hasSpellZones: false,
    hasBarrier: false,
    hasLegendary: false,
    moduleTools: [],
    reserveCount: 0,
    hasControlled: false,
    hasMotion: false,
    hasMoveColor: false,
    modeActive: false,
};

const SIMPLE: Record<DmBlockId, DmToolId[]> = {
    battle: [
        'rollInitiative',
        'completeBattle',
        'battlePlan',
        'battlePlanPending',
    ],
    party: ['addParticipant', 'pHp', 'pConditions', 'pKill', 'pRemove'],
    map: ['place', 'wall', 'difficult', 'hazard', 'erase', 'weather', 'light'],
    atmosphere: ['playerView'],
    sound: [],
};

const ADVANCED: Record<DmBlockId, DmToolId[]> = {
    battle: [
        'reorderInitiative',
        'buffEnemies',
        'debuffEnemies',
        'resetBattle',
    ],
    party: [
        'castSpell',
        'randomUnits',
        'refreshSources',
        'reserve',
        'pControl',
        'pLegendary',
        'pLair',
        'pToReserve',
    ],
    map: [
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
    ],
    atmosphere: ['fx', 'followTurn'],
    sound: [],
};

const ids = (
    block: DmBlockId,
    mode: 'simple' | 'advanced',
    used = toolsInUse(NONE)
) => visibleTools(block, mode, used).map((t) => t.id);

const BLOCKS = Object.keys(SIMPLE) as DmBlockId[];

describe('dm tool catalog', () => {
    it.each(BLOCKS)('%s: simple tier', (block) => {
        expect(ids(block, 'simple')).toEqual(SIMPLE[block]);
    });

    it.each(BLOCKS)('%s: advanced adds the advanced tier', (block) => {
        expect(ids(block, 'advanced')).toEqual(
            expect.arrayContaining([...SIMPLE[block], ...ADVANCED[block]])
        );
        expect(ids(block, 'advanced')).toHaveLength(
            SIMPLE[block].length + ADVANCED[block].length
        );
    });

    it('has unique ids and no nextTurn', () => {
        const all = DM_TOOLS.map((t) => t.id as string);

        expect(new Set(all).size).toBe(all.length);
        expect(all).not.toContain('nextTurn');
    });
});

describe('toolsInUse', () => {
    it.each<[string, Partial<typeof NONE>, DmBlockId, DmToolId[]]>([
        ['fog', { hasFog: true }, 'map', ['fog']],
        ['legendary', { hasLegendary: true }, 'party', ['pLegendary']],
        ['spell zone', { hasSpellZones: true }, 'map', ['eraseZone']],
        [
            'edges',
            { hasEdges: true },
            'map',
            ['edgeWall', 'edgeBars', 'edgeErase', 'edgeBreak', 'edgeRestore'],
        ],
        ['reserve', { reserveCount: 2 }, 'party', ['reserve']],
        ['barrier', { hasBarrier: true }, 'map', ['barrier']],
        ['module tool', { moduleTools: ['pLair'] }, 'party', ['pLair']],
        ['controlled', { hasControlled: true }, 'party', ['pControl']],
        ['motion', { hasMotion: true }, 'map', ['motion']],
        ['moveColor', { hasMoveColor: true }, 'map', ['moveColor']],
        ['mode', { modeActive: true }, 'map', ['modeTools']],
    ])('%s stays visible in simple mode', (_, flags, block, expected) => {
        const used = toolsInUse({ ...NONE, ...flags });

        expect([...used].sort()).toEqual([...expected].sort());
        expect(ids(block, 'simple', used)).toEqual(
            expect.arrayContaining(expected)
        );
    });

    it('reserve count 0 is not in use', () => {
        expect(toolsInUse(NONE).size).toBe(0);
    });
});
