import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { aiRoutes, callsModel } from './helpers/ai-routes';
import { ROOT } from './helpers/static-graph';

const h = vi.hoisted(() => ({
    model: vi.fn(async () => {
        throw new Error('a model was called');
    }),
    spent: [] as { scope: string; limit: number; windowSeconds: number }[],
    denied: null as string | null,
}));

vi.mock('ai', async (orig) => ({
    ...(await orig<typeof import('ai')>()),
    generateText: h.model,
    generateObject: h.model,
    generateImage: h.model,
    streamText: h.model,
}));
vi.mock('@/lib/ai/provider/crypto', () => ({ isAiConfigured: () => true }));
vi.mock('@/lib/ai/mcp/api-tokens', () => ({
    verifyApiToken: async () => ({
        id: 't1',
        campaignId: 'c1',
        userId: 'dm',
        scopes: ['content:read'],
        locale: 'en',
    }),
}));
vi.mock('@/lib/server/billing/entitlements', async () => {
    const { entitlementsStub } = await import('@/lib/test/mock-entitlements');

    const stub = entitlementsStub();

    return { ...stub, assertFeature: vi.fn(stub.assertFeature) };
});
vi.mock('@/lib/utils/api/api-auth', async (orig) => {
    const access = async () => ({
        userId: 'dm',
        isDM: true,
        campaign: { id: 'c1', demoOwnerId: null, members: [] },
    });

    return {
        ...(await orig<typeof import('@/lib/utils/api/api-auth')>()),
        requireDM: access,
        requireCampaignAccess: access,
    };
});
vi.mock('@/lib/db', () => ({
    prisma: {
        campaign: { findUnique: async () => ({ demoOwnerId: null }) },
        scenarioPage: {
            findUnique: async () => ({ id: 'p1', campaignId: 'c1', version: 1 }),
        },
        scenarioPageSummary: { findUnique: async () => null },
    },
}));
vi.mock('@/lib/utils/api/request/rate-limit', async (orig) => ({
    ...(await orig<typeof import('@/lib/utils/api/request/rate-limit')>()),
    checkRateLimit: async ({
        scope,
        limit,
        windowSeconds,
    }: (typeof h.spent)[number]) => {
        h.spent.push({ scope, limit, windowSeconds });

        return {
            allowed: scope !== h.denied,
            count: 1,
            limit,
            retryAfterSeconds: 7,
        };
    },
}));

import { API_ERRORS } from '@/lib/constants/api-errors';
import { HERO_KINDS } from '@/lib/constants/characters/hero-kinds';
import { AI_RATE_LIMITS } from '@/lib/constants/platform/ai';
import {
    PLAN_FEATURES,
    PLAN_IDS,
    type PlanFeature,
} from '@/lib/constants/platform/plans';
import { SHOW_ACTIONS } from '@/lib/server/assistant/actions/show';
import {
    assertFeature,
    getCampaignPlan,
} from '@/lib/server/billing/entitlements';
import { AI_PLAYER_RATE_LIMIT } from '@/lib/utils/api/request/rate-limit';

type Limit = { limit: number; windowSeconds: number };

type Guard = {
    feature: PlanFeature;
    limits: Record<string, Limit>;
    body?: unknown;
    headers?: Record<string, string>;
    /** Set when the plan is checked by the action the route runs, not by the route. */
    runAction?: () => Promise<unknown>;
};

const CAMPAIGN = 'app/api/campaigns/[id]';

const HERO = { name: 'A', race: 'elf', archetype: HERO_KINDS[0], class: 'mage' };

const SLIDE = {
    prompt: 'A tavern',
    provider: 'openai',
    model: 'gpt-image-2',
    aspect: '16:9',
    useCampaignStyle: false,
};

async function generateSlide() {
    const action = SHOW_ACTIONS.find(({ id }) => id === 'show.generate');

    if (!action || !('external' in action) || !action.external)
        throw new Error('show.generate has no external step');

    return action.external(
        { actor: { campaignId: 'c1', userId: 'dm' } } as never,
        { explicitRequest: true, body: SLIDE },
        new AbortController().signal
    );
}

/** Handlers that call a model. The same table for people: docs/architecture/billing.md. */
const GUARDED: Record<string, Guard> = {
    [`POST ${CAMPAIGN}/ai/threads/[threadId]/chat`]: {
        feature: 'aiAssistant',
        limits: { 'assistant-chat': AI_RATE_LIMITS.chat },
    },
    [`POST ${CAMPAIGN}/scenario/[pageId]/summary`]: {
        feature: 'aiAssistant',
        limits: { 'scenario-summary': AI_RATE_LIMITS.summary },
    },
    [`POST ${CAMPAIGN}/sessions/[sessionId]/retell`]: {
        feature: 'aiAssistant',
        limits: { 'session-retell': AI_RATE_LIMITS.summary },
    },
    [`POST ${CAMPAIGN}/content-import/[kind]/ai-map`]: {
        feature: 'aiAssistant',
        limits: { 'content-import-ai-map': AI_PLAYER_RATE_LIMIT },
        body: { headers: ['Name'], sample: [{ Name: 'Wolf' }] },
    },
    [`POST ${CAMPAIGN}/characters/draft/backstory`]: {
        feature: 'aiAssistant',
        limits: { 'draft-backstory': AI_PLAYER_RATE_LIMIT },
        body: HERO,
    },
    [`POST ${CAMPAIGN}/characters/draft/avatar`]: {
        feature: 'aiImages',
        limits: { 'draft-avatar': AI_PLAYER_RATE_LIMIT },
        body: HERO,
    },
    [`POST ${CAMPAIGN}/decks/generate-image`]: {
        feature: 'aiImages',
        limits: { 'ai-slide-image': AI_RATE_LIMITS.slideImage },
        body: SLIDE,
    },
    [`POST ${CAMPAIGN}/assistant/intents/[intentId]/confirm`]: {
        feature: 'aiImages',
        limits: { 'assistant-confirm': { limit: 20, windowSeconds: 60 } },
        runAction: generateSlide,
    },
    'POST app/api/mcp': {
        feature: 'mcpTokens',
        limits: {
            mcp: AI_RATE_LIMITS.mcp,
            'mcp-campaign': AI_RATE_LIMITS.mcpCampaign,
        },
        headers: { authorization: 'Bearer dndt_x' },
    },
};

/** Handlers that only import code with a model call; the value says why none is made. */
const NO_MODEL_CALL: Record<string, string> = {
    [`GET ${CAMPAIGN}/ai/threads/[threadId]/chat`]: 'reads a saved run',
    [`DELETE ${CAMPAIGN}/ai/threads/[threadId]/chat`]: 'cancels a run',
    [`POST ${CAMPAIGN}/ai/threads/[threadId]/context-preview`]:
        'builds the context to show it',
    [`GET ${CAMPAIGN}/assistant/source-notes`]: 'lists notes',
    [`GET ${CAMPAIGN}/assistant/intents`]: 'lists proposals',
    [`GET ${CAMPAIGN}/assistant/intents/[intentId]`]: 'reads a proposal',
    [`GET ${CAMPAIGN}/assistant/intents/[intentId]/receipt`]: 'reads a receipt',
    [`POST ${CAMPAIGN}/assistant/intents/[intentId]/reject`]:
        'closes a proposal',
    [`PUT ${CAMPAIGN}/assistant/policy`]: 'saves the execution mode',
    [`GET ${CAMPAIGN}/characters/draft/backstory`]: 'availability flag',
    [`GET ${CAMPAIGN}/content-import/[kind]/ai-map`]: 'availability flag',
    [`DELETE ${CAMPAIGN}/decks/generated-image`]: 'removes a stored file',
    'GET app/api/mcp': 'tools run over POST only',
    'DELETE app/api/mcp': 'tools run over POST only',
};

type Handler = (
    req: Request,
    ctx: { params: Promise<Record<string, string>> }
) => Promise<Response>;

const loadRoute = (route: string): Promise<Record<string, Handler>> =>
    import(/* @vite-ignore */ path.join(ROOT, route));

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

async function call(key: string, { body, headers }: Guard): Promise<Response> {
    const [method, route] = key.split(' ');

    const handler = (await loadRoute(`${route}/route.ts`))[method];

    return handler(
        new Request('http://x/', {
            method,
            headers: { origin: 'http://x', host: 'x', ...headers },
            body: JSON.stringify(body ?? {}),
        }),
        {
            params: Promise.resolve({
                id: 'c1',
                threadId: 't1',
                pageId: 'p1',
                sessionId: 's1',
                intentId: 'i1',
                kind: 'units',
            }),
        }
    );
}

const lowestPlanWith = (feature: PlanFeature) =>
    PLAN_IDS.findIndex((plan) => PLAN_FEATURES[plan][feature]);

const spentOf = (limits: Guard['limits']) =>
    Object.entries(limits).map(([scope, limit]) => ({ scope, ...limit }));

describe('AI route -> plan feature and rate limit', () => {
    beforeEach(() => {
        h.model.mockClear();
        h.spent.length = 0;
        h.denied = null;
        vi.mocked(assertFeature).mockClear();
    });

    it('every handler of a route that reaches a model is in one of the tables', async () => {
        const routes = aiRoutes();

        const handlers = await Promise.all(
            routes.map(async (route) => {
                const exported = await loadRoute(route);

                return METHODS.filter((method) => method in exported).map(
                    (method) => `${method} ${path.posix.dirname(route)}`
                );
            })
        );

        expect(handlers.flat().sort()).toEqual(
            [...Object.keys(GUARDED), ...Object.keys(NO_MODEL_CALL)].sort()
        );
    });

    it.each(Object.entries(GUARDED))(
        '%s: refused without the plan feature, no limit spent',
        async (key, guard) => {
            const plan = PLAN_IDS[lowestPlanWith(guard.feature) - 1];

            vi.mocked(getCampaignPlan).mockResolvedValue(plan);

            if (guard.runAction)
                await expect(guard.runAction()).rejects.toMatchObject({
                    message: API_ERRORS.PLAN_FEATURE,
                    status: 403,
                });
            else {
                const res = await call(key, guard);

                expect(res.status).toBe(403);
                expect(await res.json()).toMatchObject({
                    errorKey: API_ERRORS.PLAN_FEATURE,
                });
            }

            expect(assertFeature).toHaveBeenLastCalledWith(plan, guard.feature);
            expect(h.spent).toEqual([]);
            expect(h.model).not.toHaveBeenCalled();
        }
    );

    it.each(
        Object.entries(GUARDED).flatMap(([key, guard]) =>
            Object.keys(guard.limits).map((scope) => [key, scope] as const)
        )
    )('%s: 429 over the %s limit', async (key, scope) => {
        const guard = GUARDED[key];

        h.denied = scope;
        vi.mocked(getCampaignPlan).mockResolvedValue(
            PLAN_IDS[lowestPlanWith(guard.feature)]
        );

        expect((await call(key, guard)).status).toBe(429);

        const limits = spentOf(guard.limits);

        expect(h.spent).toEqual(
            limits.slice(0, limits.findIndex((l) => l.scope === scope) + 1)
        );
        expect(h.model).not.toHaveBeenCalled();
    });
});

describe('model call detector', () => {
    it.each([
        "import { generateText } from 'ai';",
        "import {\n    APICallError,\n    streamText as run,\n} from 'ai';",
        "import { experimental_transcribe } from 'ai';",
        "import { ToolLoopAgent } from 'ai';",
    ])('sees %j', (source) => expect(callsModel(source)).toBe(true));

    it.each([
        "import { APICallError, RetryError } from 'ai';",
        "import type { LanguageModel } from 'ai';",
        "import { tool, type ToolSet } from 'ai';",
        "import { generateText } from './mine';",
    ])('ignores %j', (source) => expect(callsModel(source)).toBe(false));
});
