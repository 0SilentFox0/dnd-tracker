import type { PrismaClient } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { executorDatabase } from './fixtures/executor-db';

import '@/lib/test/install-systems';

const h = vi.hoisted(() => ({ db: {} as object }));

vi.mock('@/lib/db', () => ({
    prisma: new Proxy({}, { get: (_, key) => Reflect.get(h.db, key) }),
}));
vi.mock('@/lib/i18n/translate/translator', async () => {
    const { NAMESPACES } = await import('@/lib/i18n/config');

    const { loadMessages } = await import('@/lib/i18n/scopes/messages');

    const { runtimeTranslator } =
        await import('@/lib/i18n/translate/runtime-translator');

    return {
        getTranslator: async (locale: 'uk' | 'en') =>
            runtimeTranslator({
                locale,
                messages: await loadMessages(locale, NAMESPACES, {
                    addOnly: true,
                }),
            }),
    };
});

import { toolsFor } from '@/lib/ai/tools';
import { mechanicGuideTool, proposeMechanicTool } from '@/lib/ai/tools/mechanic';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { AI_LIMITS } from '@/lib/constants/platform/ai';
import { MECHANIC_DRAFT_ACTION } from '@/lib/server/assistant/actions/mechanic-draft';
import { draftMechanic } from '@/lib/server/assistant/actions/mechanic-draft-build';
import { createActionCatalog } from '@/lib/server/assistant/catalog';
import { createAssistantExecutor } from '@/lib/server/assistant/execution/execute';
import {
    MECHANIC_GUIDE_CHARS,
    mechanicGuide,
} from '@/lib/server/assistant/reads/mechanic-guide';
import type { AssistantCaller } from '@/lib/server/assistant/types';
import { inputJsonSchema } from '@/lib/server/content/schema/json-schema';
import { parseRules } from '@/lib/utils/rules/schema';
import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';
import type { MechanicDraftView } from '@/types/assistant';

const caller: AssistantCaller = {
    actor: {
        campaignId: 'campaign',
        userId: 'dm',
        via: 'session',
        isDM: true,
        scopes: null,
    },
    tokenId: null,
    threadId: 'thread',
    channel: 'chat',
    locale: 'uk',
};

const fatigueScale = {
    id: 'fatigue',
    name: 'Fatigue',
    color: '',
    appliesTo: 'heroes',
    min: 0,
    max: 5,
    start: 0,
    visibleTo: 'allies',
    keep: 'always',
    recovery: [{ on: 'longRest', to: 'start' }],
    fear: false,
    thresholds: [
        {
            id: 'tired',
            name: 'Exhausted',
            when: 'atLeast',
            value: 3,
            effects: [
                { kind: 'modifyStat', stat: 'speed', flat: -10 },
            ],
        },
    ],
};

const gain = {
    trigger: { event: 'battleStart' },
    effects: [
        { kind: 'changeScale', scale: 'fatigue', op: 'add', amount: 1 },
    ],
};

const fatigue = (ability: object = gain, extra: object = {}) => ({
    summary: 'Fatigue',
    mechanic: { name: 'Fatigue', appliesTo: 'heroes', ability },
    scale: fatigueScale,
    ...extra,
});

const plain = {
    summary: 'Riposte',
    mechanic: {
        name: 'Riposte',
        appliesTo: 'all',
        ability: {
            trigger: { event: 'attack', phase: 'after', role: 'target' },
            limits: { perRound: 1 },
            effects: [{ kind: 'strikeBack', usesReaction: true }],
        },
    },
};

let fixture: ReturnType<typeof executorDatabase>;

let stored: Record<string, unknown>;

let versions: Array<{ source: string }>;

let mode: 'review' | 'auto';

beforeEach(async () => {
    const { SCALE_COLORS } = await import('@/lib/utils/rules/scales/schema');

    fatigueScale.color = SCALE_COLORS[0];
    fixture = executorDatabase();
    stored = { system: { key: 'd20' } };
    versions = [];
    mode = 'review';

    Object.assign(fixture.db, {
        campaign: {
            findUnique: async () => ({ rules: stored }),
            update: async ({ data }: { data: Record<string, unknown> }) => {
                if (data.rules)
                    stored = data.rules as Record<string, unknown>;

                return { contentVersion: 1 };
            },
        },
        campaignRulesVersion: {
            findFirst: async () => null,
            findMany: async () => [],
            create: async ({ data }: { data: { source: string } }) => {
                versions.push(data);
            },
        },
        character: { count: async () => 0 },
        unit: { count: async () => 0, findMany: async () => [] },
        spell: { findMany: async () => [] },
        aiThread: { findFirst: async () => ({ executionMode: mode }) },
    });
    h.db = fixture.db as PrismaClient;
});

const engine = () =>
    createAssistantExecutor({
        db: fixture.db,
        catalog: createActionCatalog([MECHANIC_DRAFT_ACTION]),
        effects: { invalidate: async () => {} },
    });

const propose = (input: unknown, requestId = 'r1') =>
    engine().dispatchAction(caller, {
        actionId: 'rules.propose-mechanic',
        requestId,
        input,
    });

const pendingId = async (input: unknown) => {
    const out = await propose(input);

    if (out.kind !== 'pending') throw new Error(out.kind);

    return out.intent.id;
};

const preview = () =>
    [...fixture.state.intents.values()][0].preview as {
        changes: Array<{ path: string; after: MechanicDraftView }>;
        warnings: string[];
    };

const mechanics = () => parseRules(stored).customMechanics.list;

describe('rules.propose-mechanic: preview', () => {
    it('reads a fatigue mechanic with its scale as sentences', async () => {
        await pendingId(fatigue());

        const [change] = preview().changes;

        expect(change.path).toBe('$mechanic');
        expect(change.after.sections.map((s) => s.title)).toEqual([
            'Fatigue',
            'Fatigue',
        ]);
        expect(change.after.odds.length).toBeGreaterThan(1);
        expect(JSON.stringify(change.after)).not.toContain('"kind"');
        expect(preview().warnings).toHaveLength(1);
        expect(mechanics()).toHaveLength(0);
    });

    it('takes a mechanic without a scale', async () => {
        await pendingId(plain);

        expect(preview().changes[0].after.sections).toHaveLength(1);
    });

    it('warns about a contradiction the draft would bring', async () => {
        const endless = structuredClone(plain);

        endless.mechanic.ability = {
            ...endless.mechanic.ability,
            limits: {} as { perRound: number },
            effects: [{ kind: 'strikeBack', usesReaction: false }],
        };

        await pendingId(endless);

        expect(preview().warnings).toHaveLength(2);
    });

    it('waits for the DM in auto mode too', async () => {
        mode = 'auto';

        expect((await propose(plain)).kind).toBe('pending');
    });
});

describe('rules.propose-mechanic: refusals', () => {
    const refused = (input: unknown, message: string) =>
        expect(propose(input)).rejects.toMatchObject({ status: 422, message });

    it('names the path of a misspelt field', async () => {
        const typo = fatigue({ ...gain, limits: { perRonud: 1 } });

        await expect(propose(typo)).rejects.toMatchObject({
            status: 422,
            message: API_ERRORS.MECHANIC_DRAFT_UNKNOWN_FIELD,
            params: { names: 'mechanic.ability.limits.perRonud' },
        });
        expect(fixture.state.intents.size).toBe(0);
    });

    it('refuses a field a mechanic never takes', () =>
        refused(
            fatigue({ ...gain, limits: { chance: 50 } }),
            API_ERRORS.MECHANIC_DRAFT_INVALID
        ));

    it('refuses an effect of a module the campaign does not play', () =>
        refused(
            fatigue({ ...gain, effects: [{ kind: 'stabilize' }] }),
            API_ERRORS.MECHANIC_DRAFT_EFFECT
        ));

    it('refuses a creature of another campaign', () =>
        refused(
            {
                ...plain,
                mechanic: {
                    ...plain.mechanic,
                    ability: {
                        trigger: { event: 'action' },
                        effects: [{ kind: 'summon', unitId: 'foreign' }],
                    },
                },
            },
            API_ERRORS.MECHANIC_DRAFT_FOREIGN_REF
        ));

    const withThreshold = (effect: object, system = 'd20') => {
        stored = { system: { key: system } };

        return propose({
            ...fatigue(),
            scale: {
                ...fatigueScale,
                thresholds: [
                    { ...fatigueScale.thresholds[0], effects: [effect] },
                ],
            },
        });
    };

    it.each([
        [
            { kind: 'modifyStat', stat: 'speed', flat: { formula: 'nonsense_var + 1' } },
            'd20',
            API_ERRORS.MECHANIC_DRAFT_VARIABLE,
        ],
        [
            { kind: 'modifyStat', stat: 'speed', flat: { formula: 'wis_mod' } },
            'wfrp',
            API_ERRORS.MECHANIC_DRAFT_VARIABLE,
        ],
        [
            { kind: 'flag', flag: 'conditionImmunity', conditions: ['poisoned'] },
            'wfrp',
            API_ERRORS.MECHANIC_DRAFT_CONDITION,
        ],
    ])('checks the threshold effects of the scale: %j', async (effect, system, error) => {
        await expect(withThreshold(effect, system)).rejects.toMatchObject({
            status: 422,
            message: error,
            issues: [{ path: ['scale', 'thresholds', '0', 'effects'] }],
        });
    });

    it('takes a condition key mentioned in free text', async () => {
        const text = { ...gain, description: 'Like custom:none, but not quite' };

        await expect(propose(fatigue(text))).resolves.toMatchObject({
            kind: 'pending',
        });
    });

    it('refuses a scale that is neither stored nor proposed', () =>
        refused(
            { summary: 'x', mechanic: fatigue().mechanic },
            API_ERRORS.MECHANIC_DRAFT_SCALE_MISSING
        ));

    it('refuses the 31st own mechanic', async () => {
        const id = await pendingId(plain);

        await engine().confirmIntent(caller.actor, id);

        const [one] = mechanics();

        stored = {
            ...stored,
            customMechanics: {
                list: Array.from({ length: 30 }, (_, i) => ({
                    ...one,
                    id: `m${i}`,
                })),
            },
        };

        await expect(propose(plain, 'r2')).rejects.toMatchObject({
            message: API_ERRORS.MECHANIC_DRAFT_LIMIT,
        });
    });
});

describe('rules.propose-mechanic: confirmation', () => {
    it('writes the mechanic and the scale switched off, as the assistant', async () => {
        const id = await pendingId(fatigue());

        await engine().confirmIntent(caller.actor, id);

        const rules = parseRules(stored);

        expect(mechanics()).toMatchObject([{ name: 'Fatigue', enabled: false }]);
        expect(rules.scales.list.find((s) => s.id === 'fatigue')).toMatchObject(
            { enabled: false }
        );
        expect(versions.at(-1)?.source).toBe('assistant');

        await engine().confirmIntent(caller.actor, id);

        expect(mechanics()).toHaveLength(1);
    });

    it('goes stale when the rules changed after the draft', async () => {
        const id = await pendingId(plain);

        stored = { system: { key: 'd20' }, scales: { list: [] } };
        stored = {
            ...stored,
            customMechanics: {
                list: [],
                seeded: ['counterBlow'],
            },
        };

        await expect(
            engine().confirmIntent(caller.actor, id)
        ).rejects.toMatchObject({ status: 409 });
        expect(mechanics()).toHaveLength(0);
        expect(versions).toHaveLength(0);
    });
});

describe('rules.propose-mechanic: the rules moved so that the draft no longer fits', () => {
    const goesStale = async (input: unknown, move: () => void) => {
        const id = await pendingId(input);

        move();

        const before = stored;

        await expect(
            engine().confirmIntent(caller.actor, id)
        ).rejects.toMatchObject({ status: 409 });
        expect(fixture.state.intents.get(id)?.status).toBe('stale');
        expect(stored).toBe(before);
        expect(versions).toHaveLength(0);
    };

    it('when the limit of own mechanics is reached', () =>
        goesStale(plain, () => {
            const [one] = parseRules({
                system: { key: 'd20' },
                customMechanics: {
                    list: [
                        {
                            ...plain.mechanic,
                            id: 'm',
                            enabled: false,
                            ability: {
                                ...plain.mechanic.ability,
                                id: 'm',
                                name: 'm',
                            },
                        },
                    ],
                },
            }).customMechanics.list;

            stored = {
                system: { key: 'd20' },
                customMechanics: {
                    list: Array.from({ length: 30 }, (_, i) => ({
                        ...one,
                        id: `m${i}`,
                    })),
                },
            };
        }));

    it('when the id of the proposed scale is taken', () =>
        goesStale(fatigue(), () => {
            stored = {
                system: { key: 'd20' },
                scales: { list: [{ ...fatigueScale, enabled: false }] },
            };
        }));
});

describe('the two tools', () => {
    const names = (scopes: Parameters<typeof toolsFor>[0]) =>
        toolsFor(scopes).map((t) => t.name);

    it('hides the draft from a token without content:write', () => {
        expect(names(['content:read'])).toContain('mechanic_guide');
        expect(names(['content:read'])).not.toContain('propose_mechanic');
        expect(names(['content:write'])).toContain('propose_mechanic');
    });

    it('have schemas a model can read', () => {
        for (const tool of [mechanicGuideTool, proposeMechanicTool])
            expect(
                JSON.stringify(inputJsonSchema(tool.input)).length
            ).toBeLessThanOrEqual(AI_LIMITS.schemaToolChars);
    });
});

describe('rules.mechanic-guide', () => {
    const bases = (SYSTEM_META as readonly SystemMeta[])
        .filter((m) => m.kind !== 'addon')
        .map((m) => m.module);

    it.each(bases)('%s: fits, and its examples are accepted', async (key) => {
        stored = { system: { key } };

        const guide = await mechanicGuide('campaign', 'uk');

        expect(JSON.stringify(guide).length).toBeLessThanOrEqual(
            MECHANIC_GUIDE_CHARS
        );
        expect(guide.triggers).toContain('turnStart');

        for (const example of guide.examples)
            await draftMechanic('campaign', parseRules(stored), example);
    });

    it('shows examples for d20', async () => {
        expect(
            (await mechanicGuide('campaign', 'en')).examples.length
        ).toBeGreaterThan(1);
    });
});
