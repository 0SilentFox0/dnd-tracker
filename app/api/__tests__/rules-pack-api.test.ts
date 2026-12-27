import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET, POST } from '@/app/api/campaigns/[id]/rules/pack/route';
import * as apiAuth from '@/lib/utils/api/api-auth';
import { checkRateLimit } from '@/lib/utils/api/request/rate-limit';
import type { RulesPack } from '@/lib/utils/rules/share/pack';
import type {
    PackImportAdded,
    PackImportPreview,
} from '@/lib/utils/rules/share/wire';

const store = vi.hoisted(() => ({
    rules: {} as Record<string, unknown>,
    demoOwnerId: null as string | null,
    versions: [] as { source: string; rules: unknown }[],
    units: [] as { id: string; name: string }[],
    writes: 0,
}));

vi.mock('@/lib/utils/api/api-auth', () => ({
    requireDM: vi.fn(),
    requireCampaignAccess: vi.fn(),
}));
vi.mock('@/lib/ai/mcp/api-tokens', () => ({
    verifyApiToken: vi.fn(async () => ({
        id: 't',
        campaignId: 'c1',
        userId: 'u',
        scopes: ['content:read', 'content:write'],
        locale: 'en',
    })),
}));
vi.mock('@/lib/ai/mcp/token-admission', () => ({
    refuseToken: vi.fn(async () => null),
}));
vi.mock('@/lib/utils/api/request/rate-limit', () => ({
    checkRateLimit: vi.fn(async () => ({ allowed: true })),
    rateLimitResponse: vi.fn(),
}));
vi.mock('@/lib/i18n/locale/request-locale', () => ({
    getRequestLocale: vi.fn(async () => 'en'),
}));
vi.mock('@/lib/db', () => {
    const campaign = {
        findUnique: async () => ({
            rules: structuredClone(store.rules),
            demoOwnerId: store.demoOwnerId,
        }),
        update: async ({ data }: { data: { rules?: object } }) => {
            // the content version bump carries no rules
            if (data.rules) {
                store.writes++;
                store.rules = structuredClone(data.rules) as never;
            }

            return { contentVersion: 1 };
        },
    };

    const counts = {
        character: { count: async () => 0 },
        unit: { count: async () => 0 },
    };

    return {
        prisma: {
            ...counts,
            campaign,
            unit: { ...counts.unit, findMany: async () => store.units },
            spell: { findMany: async () => [] },
            $transaction: async (run: (tx: object) => unknown) =>
                run({
                    ...counts,
                    campaign,
                    $queryRaw: async () => [{ id: 'c1' }],
                    campaignRulesVersion: {
                        findFirst: async () => null,
                        findMany: async () => [],
                        create: async ({
                            data,
                        }: {
                            data: { source: string; rules: unknown };
                        }) => store.versions.push(data),
                    },
                }),
        },
    };
});

const params = { params: Promise.resolve({ id: 'c1' }) };

const UNIT = `c${'u'.repeat(24)}`;

const START = {
    system: { key: 'homm' },
    criticals: { critOn: 19 },
    customMechanics: { list: [] },
};

const mechanic = (id: string, effects: object[] = [{ kind: 'note', text: id }]) => ({
    id,
    name: id,
    enabled: true,
    appliesTo: 'all',
    ability: {
        id,
        name: id,
        trigger: {
            event: effects.some((e) => 'unitId' in e) ? 'action' : 'turnStart',
        },
        effects,
    },
});

const pack = (extra: Partial<RulesPack> = {}): RulesPack => ({
    format: 'critnest.rules',
    v: 1,
    system: { key: 'homm', modules: [] },
    mechanics: [mechanic('tired')],
    scales: [],
    conditions: [],
    ...extra,
});

const send = (body: unknown, headers: Record<string, string> = {}) =>
    POST(
        new Request('http://x', {
            method: 'POST',
            headers,
            body: typeof body === 'string' ? body : JSON.stringify(body),
        }),
        params
    );

const preview = async (body: object = { pack: pack() }) =>
    (await (await send(body)).json()) as PackImportPreview;

const save = async (body: { pack: RulesPack; choices?: object }) =>
    send({ ...body, basis: (await preview(body)).basis });

const access = () =>
    ({ userId: 'u', isDM: true, campaign: { id: 'c1' } }) as never;

beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(store, {
        rules: structuredClone(START),
        demoOwnerId: null,
        versions: [],
        units: [],
        writes: 0,
    });
    vi.mocked(apiAuth.requireDM).mockResolvedValue(access());
});

describe('rules pack API: access', () => {
    const get = (headers: Record<string, string> = {}) =>
        GET(new Request('http://x', { headers }), params);

    it('refuses a player', async () => {
        vi.mocked(apiAuth.requireDM).mockResolvedValue(
            NextResponse.json({ error: 'x' }, { status: 403 }) as never
        );

        expect((await get()).status).toBe(403);
        expect((await send({ pack: pack() })).status).toBe(403);
    });

    it('refuses an API token even with write scope', async () => {
        const headers = { authorization: 'Bearer x' };

        expect((await get(headers)).status).toBe(403);
        expect((await send({ pack: pack() }, headers)).status).toBe(403);
    });

    it('refuses a demo copy', async () => {
        store.demoOwnerId = 'someone';

        expect((await get()).status).toBe(403);
        expect((await send({ pack: pack() })).status).toBe(403);
        expect(store.writes).toBe(0);
    });
});

describe('rules pack API: limits', () => {
    const scopes = () =>
        vi
            .mocked(checkRateLimit)
            .mock.calls.map(([x]) => `${x.scope}:${x.limit}`);

    it('counts reads apart from the write', async () => {
        await GET(new Request('http://x'), params);

        const { basis } = await preview();

        expect(scopes()).toEqual(['rulesPackRead:120', 'rulesPackRead:120']);

        await send({ pack: pack(), basis });

        expect(scopes()[2]).toBe('rulesPack:20');
    });
});

describe('rules pack API: the file', () => {
    it('refuses a body over the size limit', async () => {
        const res = await send({ pack: 'x'.repeat(257 * 1024) });

        expect(res.status).toBe(413);
    });

    it.each([
        [{ format: 'other' }, 'errors.rulesPackFormat'],
        [{ v: 2 }, 'errors.rulesPackNewer'],
    ])('refuses %j', async (broken, key) => {
        const res = await send({ pack: { ...pack(), ...broken } });

        expect(res.status).toBe(400);
        expect(await res.json()).toMatchObject({ error: key });
    });

    it('survives a very deep entry', async () => {
        const deep = '['.repeat(20_000) + ']'.repeat(20_000);

        const res = await send(
            `{"pack":${JSON.stringify(pack({ mechanics: [] })).replace('"mechanics":[]', `"mechanics":[${deep}]`)}}`
        );

        expect(res.status).toBe(200);
        expect((await res.json()).plan.entries[0].problems).toEqual([
            { code: 'tooBig' },
        ]);
    });

    it('exports the picked mechanics privately', async () => {
        store.rules = { ...START, customMechanics: { list: [mechanic('a')] } };

        const res = await GET(
            new Request('http://x?mechanics=a'),
            params
        );

        expect(res.headers.get('cache-control')).toContain('no-store');
        expect((await res.json()).pack.mechanics).toHaveLength(1);
    });
});

describe('rules pack API: import', () => {
    it('plans without writing and says the rules in words', async () => {
        const result = await preview();

        expect(result.plan.entries[0]).toMatchObject({ choice: 'take' });
        expect(result.texts['mechanic:0'].join(' ')).toContain('tired');
        expect(result).not.toHaveProperty('plan.patch');
        expect(store.writes).toBe(0);
        expect(store.versions).toEqual([]);
    });

    it('names an unnamed ready mechanic in the plan and in a separate copy', async () => {
        const ready = { ...mechanic('counter'), name: '', ready: 'counterBlow' };

        const body = { pack: pack({ mechanics: [ready] }) };

        const [entry] = (await preview(body)).plan.entries;

        const name = 'rules.readyMechanics.counterBlow.name';

        expect(entry.name).toBe(name);

        await save({ ...body, choices: { 'mechanic:0': 'separate' } });

        expect(store.rules).toMatchObject({
            customMechanics: {
                list: expect.arrayContaining([expect.objectContaining({ name })]),
            },
        });
    });

    it('writes an import version and leaves the other rules alone', async () => {
        const res = await save({ pack: pack() });

        expect(((await res.json()) as PackImportAdded).added).toEqual({
            mechanics: 1,
            scales: 0,
            conditions: 0,
        });
        expect(store.rules.criticals).toEqual(START.criticals);
        expect(store.versions.map((v) => v.source)).toEqual([
            'initial',
            'import',
        ]);
        // restoring the version before the import takes the added mechanic away
        expect(store.versions[0].rules).toEqual(START);
        expect(JSON.stringify(store.rules)).toContain('"enabled":false');
    });

    it('answers 409 when the rules moved under the plan', async () => {
        const { basis } = await preview();

        store.rules = {
            ...START,
            customMechanics: { list: [mechanic('other')] },
        };

        const res = await send({ pack: pack(), basis });

        expect(res.status).toBe(409);
        expect(store.writes).toBe(0);
    });

    it('does not overwrite a condition added meanwhile under the same key', async () => {
        const incoming = {
            key: 'custom:tired',
            name: 'Tired',
            description: 'mine',
            markers: [],
        };

        const body = { pack: pack({ mechanics: [], conditions: [incoming] }) };

        const { basis } = await preview(body);

        store.rules = {
            ...START,
            conditions: {
                custom: [{ ...incoming, description: 'theirs' }],
            },
        };

        expect((await send({ ...body, basis })).status).toBe(409);
        expect(JSON.stringify(store.rules)).toContain('theirs');
        expect(store.writes).toBe(0);
    });

    it('writes nothing when a chosen entry needs another module', async () => {
        store.rules = { system: { key: 'wfrp' } };

        const res = await save({
            pack: pack({
                mechanics: [
                    mechanic('a'),
                    mechanic('b', [
                        {
                            kind: 'applyCondition',
                            condition: 'poisoned',
                            duration: { rounds: 1 },
                        },
                    ]),
                ],
            }),
            choices: { 'mechanic:0': 'take', 'mechanic:1': 'take' },
        });

        expect(res.status).toBe(422);
        expect(store.writes).toBe(0);
    });

    it.each([
        [0, 'refMissing'],
        [1, undefined],
        [2, 'refTwice'],
    ])('finds a creature by name among %i matches', async (count, code) => {
        store.units = Array.from({ length: count }, (_, i) => ({
            id: `${UNIT}${i}`,
            name: 'wolf',
        }));

        const result = await preview({
            pack: pack({
                refs: [{ id: 'ref:0', kind: 'units', name: 'Wolf' }],
                mechanics: [
                    mechanic('a', [{ kind: 'summon', unitId: 'ref:0' }]),
                ],
            }),
        });

        expect(result.plan.entries[0].problems[0]?.code).toBe(code);
    });
});
