import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { loadBattle } from '@/lib/server/battles/store/load-battle';
import type {
    BattleDb,
    StoredParticipant,
} from '@/lib/utils/battle/store/types';
import { parseRules } from '@/lib/utils/rules/schema';

const [HERO] = JSON.parse(
    readFileSync(
        join(
            process.cwd(),
            'lib/utils/battle/store/__tests__/fixtures/e2-legacy/homm5-participants.json'
        ),
        'utf8'
    )
) as StoredParticipant[];

let battles = 0;

/** A started battle as the module version stored it: the counter is in the module's `ext` entry */
async function load(pinned: unknown, used = 1) {
    const state: Record<string, unknown> = { ...HERO.state };

    delete state.retaliationsUsed;

    const row = {
        ...HERO.columns,
        battleId: 'b1',
        state: {
            ...state,
            system: { key: 'd20', data: { ext: { retaliation: { used } } } },
        },
        snapshotHash: HERO.snapshotHash,
    };

    const rulesJson = JSON.stringify(pinned);

    const db = {
        battleScene: {
            findFirst: async () => ({
                id: `b${++battles}`,
                campaignId: 'c1',
                status: 'active',
                currentRound: 1,
                currentTurnIndex: 0,
                version: 1,
                eventSeq: 0,
                participants: [],
                battleParticipants: [row],
                campaign: { friendlyFire: false, dmUserId: 'dm', members: [] },
                mapId: null,
                mapVersion: null,
                plan: null,
            }),
        },
        battleParticipant: {
            findMany: async () => [
                {
                    id: row.id,
                    snapshot: HERO.snapshot,
                    snapshotHash: HERO.snapshotHash,
                },
            ],
        },
        $queryRaw: async () => [
            {
                hash: null,
                json: null,
                hasState: false,
                rulesHash: rulesJson,
                rulesJson,
            },
        ],
    } as unknown as BattleDb;

    const battle = await loadBattle(db, {
        battleId: `b${battles}`,
        campaignId: 'c1',
        userId: 'dm',
    });

    const data = battle!.participants[0].battleData;

    return {
        blows: (data.resolvedAbilities ?? []).filter(
            (a) => a.source.name === 'counterBlow'
        ).length,
        strikeBacks: data.strikeBacks,
    };
}

const homm = (modules?: string[], over: object = {}) => ({
    system: { key: 'homm', ...(modules && { modules }) },
    ...over,
});

const ON = { blows: 1, strikeBacks: 1 };

describe('a battle pinned with rules of the module', () => {
    it.each([
        ['no module list', homm()],
        ['the module listed', homm(['morale', 'retaliation'])],
        [
            'a dnd5e campaign with the module',
            { system: { key: 'dnd5e', modules: ['retaliation'] } },
        ],
    ])(
        'gives the mechanic and keeps the spent reaction: %s',
        async (_, raw) => {
            expect(await load(raw)).toEqual(ON);
        }
    );

    it.each([
        ['switched off', homm(undefined, { actions: { retaliation: false } })],
        ['removed by the DM', homm(['morale'])],
        ['never installed', { system: { key: 'dnd5e' } }],
    ])('stays without it when %s', async (_, raw) => {
        expect((await load(raw)).blows).toBe(0);
    });

    it('reads rules pinned after the update, already seeded and parsed', async () => {
        const pinned = parseRules(homm(['retaliation']));

        expect(await load(pinned)).toEqual(ON);
    });
});
