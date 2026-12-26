import { describe, expect, it, vi } from 'vitest';

import { loadBattle } from '../load-battle';

import type { BattleDb } from '@/lib/utils/battle/store/types';
import { defaultRulesFor } from '@/lib/utils/rules/section-registry';

const DEFAULT_RULES = defaultRulesFor({ key: 'homm' });

function fakeDb(row: {
    status: string;
    rules: unknown;
    campaignRules: unknown;
    members?: { userId: string; role: string }[];
}) {
    const findFirst = vi.fn(
        async (args?: {
            select?: { campaign?: { select?: Record<string, unknown> } };
        }) =>
            args?.select?.campaign?.select?.rules
                ? { campaign: { rules: row.campaignRules } }
                : {
                      id: 'b1',
                      campaignId: 'c1',
                      name: 'Бій',
                      description: null,
                      status: row.status,
                      currentRound: 1,
                      currentTurnIndex: 0,
                      version: 1,
                      eventSeq: 0,
                      map: null,
                      audio: null,
                      rules: row.rules,
                      startedAt: null,
                      completedAt: null,
                      createdAt: new Date(0),
                      participants: [],
                      battleParticipants: [],
                      campaign: {
                          friendlyFire: false,
                          members: row.members ?? [
                              { userId: 'dm', role: 'dm' },
                          ],
                      },
                  }
    );

    return {
        battleScene: { findFirst },
        battleParticipant: { findMany: vi.fn(async () => []) },
        $queryRaw: vi.fn(async () => []),
    } as unknown as BattleDb & {
        battleScene: { findFirst: typeof findFirst };
    };
}

const load = (db: BattleDb) =>
    loadBattle(db, { battleId: 'b1', campaignId: 'c1', userId: 'dm' });

const SYS = { system: { key: 'homm' } };

const campaignRules = { ...SYS, morale: { enabled: false } };

describe('loadBattle: правила бою', () => {
    it('prepared без копії бере живі правила кампанії', async () => {
        const loaded = await load(
            fakeDb({ status: 'prepared', rules: null, campaignRules })
        );

        expect(loaded?.meta.rules.morale.enabled).toBe(false);
    });

    it('active зі старою копією без system бере system кампанії', async () => {
        const loaded = await load(
            fakeDb({
                status: 'active',
                rules: { morale: { enabled: true } },
                campaignRules,
            })
        );

        expect(loaded?.meta.rules.system).toEqual({ key: 'homm' });
        expect(loaded?.meta.rules.morale.enabled).toBe(true);
    });

    it('active з копією на старті не підхоплює пізніші зміни кампанії', async () => {
        const loaded = await load(
            fakeDb({ status: 'active', rules: SYS, campaignRules })
        );

        expect(loaded?.meta.rules).toEqual(DEFAULT_RULES);
    });

    it('active з копією правил читає саме її', async () => {
        const loaded = await load(
            fakeDb({
                status: 'active',
                rules: { ...SYS, morale: { enabled: false } },
                campaignRules: SYS,
            })
        );

        expect(loaded?.meta.rules.morale.enabled).toBe(false);
    });

    it('active без копії (бій до деплою) — правила кампанії', async () => {
        const loaded = await load(
            fakeDb({ status: 'active', rules: null, campaignRules })
        );

        expect(loaded?.meta.rules.morale.enabled).toBe(false);
    });

    it('active не читає campaign.rules', async () => {
        const db = fakeDb({
            status: 'active',
            rules: SYS,
            campaignRules,
        }) as ReturnType<typeof fakeDb>;

        await load(db);

        const selects = (
            db.battleScene.findFirst as unknown as {
                mock: {
                    calls: Array<
                        [{ select: { campaign?: { select: object } } }]
                    >;
                };
            }
        ).mock.calls;

        expect(selects).toHaveLength(1);
        expect(selects[0][0].select.campaign?.select).not.toHaveProperty(
            'rules'
        );
    });

    it('prepared читає campaign.rules окремим запитом', async () => {
        const db = fakeDb({ status: 'prepared', rules: null, campaignRules });

        await load(db);

        expect(db.battleScene.findFirst).toHaveBeenCalledTimes(2);
    });
});

describe('loadBattle: who is a DM', () => {
    const members = [
        { userId: 'dm', role: 'dm' },
        { userId: 'co-dm', role: 'dm' },
        { userId: 'u1', role: 'player' },
    ];

    it.each([
        ['dm', true, true],
        ['co-dm', true, true],
        ['u1', false, true],
        ['stranger', false, false],
    ])('%s: a DM %s, a member %s', async (userId, isDM, isMember) => {
        const db = fakeDb({
            status: 'active',
            rules: SYS,
            campaignRules,
            members,
        });

        const loaded = await loadBattle(db, {
            battleId: 'b1',
            campaignId: 'c1',
            userId,
        });

        expect(loaded).toMatchObject({ isDM, isMember });
        expect(loaded?.meta.dmUserIds).toEqual(['dm', 'co-dm']);
    });
});
