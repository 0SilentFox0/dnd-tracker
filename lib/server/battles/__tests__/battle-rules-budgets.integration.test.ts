import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import wfrpRules from '../../../../data/templates/grim-d100/rules.json';
import { battleCalls } from './support/battle-calls';
import { battleWorld } from './support/battle-world';

import { prisma } from '@/lib/db';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { loadMembership, membershipAccess } from '@/lib/utils/api/api-auth';
import { toInputJson } from '@/lib/utils/common/records/json';

// hoisted above every import: the counter has to be there before lib/db
const { countQueries } = await vi.hoisted(
    () => import('./support/query-counter')
);

const world = battleWorld('rules-budgets');

const { ids } = world;

const { run, attack, get } = battleCalls(world);

/** The critical and miscast tables of WFRP in a campaign the 5e fighters can play */
const tables = { ...wfrpRules, system: { key: 'dnd5e' } };

const TABLE_BYTES = JSON.stringify(wfrpRules).length;

const campaignRules = (rules: object) =>
    prisma.campaign.update({
        where: { id: ids.campaign },
        data: { rules: toInputJson(rules) },
    });

const battleRules = (data: { rules?: object | null; status?: string }) =>
    prisma.battleScene.update({
        where: { id: ids.battle },
        data: {
            ...(data.status && { status: data.status }),
            ...(data.rules !== undefined && { rules: toInputJson(data.rules) }),
        },
    });

const loadedRules = async () => (await world.current()).meta.rules;

describe.skipIf(!isLocalDevDatabaseEnv())('constant rule tables', () => {
    beforeAll(world.setup);

    beforeEach(async () => {
        await campaignRules(tables);
        await world.restart();
        await battleRules({ rules: tables });
    });

    afterAll(async () => {
        await world.cleanup();
        await prisma.$disconnect();
    });

    it.each<[string, () => Promise<unknown>]>([
        ['an attack', attack],
        ['the end of a turn', () => run('next-turn')],
    ])('%s does not read them again', async (_name, action) => {
        expect(TABLE_BYTES).toBeGreaterThan(20_000);
        await get();

        const { bytes } = await countQueries(action);

        expect(bytes, 'no bytes counted').toBeGreaterThan(1_000);
        expect(bytes).toBeLessThan(12_000);
    });

    it('an access check does not read them again, until the campaign changes', async () => {
        const access = () =>
            membershipAccess(ids.campaign, ids.player, {
                dmOnly: false,
                denied: 'common.forbidden' as never,
            });

        await access();

        const warm = await countQueries(access);

        expect(warm.queries.join('\n')).not.toContain('"rules"');
        expect(warm.bytes).toBeLessThan(3_000);

        await campaignRules({ ...tables, concentration: { enabled: false } });

        const changed = await loadMembership(ids.campaign, ids.player);

        expect(changed?.campaign.rules).toMatchObject({
            concentration: { enabled: false },
        });
    });

    describe('which rules a battle plays', () => {
        const off = {
            system: { key: 'dnd5e' },
            concentration: { enabled: false },
        };

        const on = {
            system: { key: 'dnd5e' },
            concentration: { enabled: true },
        };

        it('a prepared battle: the live rules of the campaign', async () => {
            await campaignRules(off);
            await battleRules({ status: 'prepared', rules: on });

            expect((await loadedRules()).concentration.enabled).toBe(false);
        });

        it('a started battle: its copy, also after the campaign changed', async () => {
            await battleRules({ rules: on });
            await loadedRules();
            await campaignRules(off);

            expect((await loadedRules()).concentration.enabled).toBe(true);

            await battleRules({ rules: off });

            expect((await loadedRules()).concentration.enabled).toBe(false);
        });

        it('a copy from before rules had a system borrows the campaign one', async () => {
            await campaignRules(off);
            await battleRules({ rules: { concentration: { enabled: true } } });

            const rules = await loadedRules();

            expect(rules.system).toEqual({ key: 'dnd5e' });
            expect(rules.concentration.enabled).toBe(true);
        });

        it('a started battle without a copy: the campaign', async () => {
            await campaignRules(off);
            await prisma.$executeRaw`UPDATE battle_scenes SET rules = NULL WHERE id = ${ids.battle}`;

            expect((await loadedRules()).concentration.enabled).toBe(false);
        });
    });
});
