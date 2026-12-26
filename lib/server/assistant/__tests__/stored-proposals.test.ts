import { beforeEach, describe, expect, it, vi } from 'vitest';

import { scenarioDatabase } from './fixtures/scenario-db';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { makeT } from '@/lib/i18n/test/mock-t';
import { SCENARIO_ACTIONS } from '@/lib/server/assistant/actions/scenario';
import { createActionCatalog } from '@/lib/server/assistant/catalog';
import { createAssistantExecutor } from '@/lib/server/assistant/execution/execute';
import {
    applyProposal,
    rejectProposal,
} from '@/lib/server/assistant/proposals';
import { linkLegacyProposal } from '@/lib/server/assistant/proposals/link';
import type { AssistantCaller } from '@/lib/server/assistant/types';
import { resolveAiOps } from '@/lib/utils/scenario/ai/ai-ops';
import type { ScenarioAiOpInput } from '@/types/ai';

const h = vi.hoisted(() => ({
    prisma: {} as Record<string, unknown>,
    removeFiles: vi.fn(),
}));

vi.mock('@/lib/db', () => ({ prisma: h.prisma }));
vi.mock('@/lib/supabase/storage/scene-slide-storage', () => ({
    removeSlideFiles: h.removeFiles,
}));

const actor = {
    campaignId: 'camp',
    userId: 'dm',
    isDM: true as const,
    via: 'session' as const,
    scopes: null,
};

const chat: AssistantCaller = {
    actor,
    channel: 'chat',
    tokenId: null,
    threadId: 'thread',
    locale: 'uk',
};

const mcp: AssistantCaller = {
    actor: { ...actor, via: 'token', scopes: ['scenario:write'] },
    channel: 'mcp',
    tokenId: 'token',
    threadId: null,
    locale: 'uk',
};

const doc = (text: string) => ({
    type: 'doc',
    content: text
        ? [{ type: 'paragraph', content: [{ type: 'text', text }] }]
        : [{ type: 'paragraph' }],
});

const content = () => ({
    legend: [],
    sections: [
        {
            id: 's',
            title: 'Ball',
            played: false,
            rows: [{ id: 'r', story: doc('Beatrice dances'), notes: doc('') }],
        },
    ],
});

const RENAME: ScenarioAiOpInput = {
    op: 'renameSection',
    sectionId: 's',
    title: 'Masquerade',
};

const NEWCOMER: ScenarioAiOpInput[] = [
    { op: 'createAcquaintance', ref: 'b', name: 'Beatrice' },
    { op: 'linkMentions', acquaintance: { ref: 'b' }, forms: ['Beatrice'] },
];

const SLIDE = {
    op: 'addSlide',
    deckId: 'deck',
    deckTitle: 'Deck',
    slide: { id: 'slide-new-1', imageUrl: 'https://x/new.webp' },
};

let base: ReturnType<typeof scenarioDatabase>;

const executor = (now?: () => Date) =>
    createAssistantExecutor({
        db: base.db,
        catalog: createActionCatalog(SCENARIO_ACTIONS),
        ...(now && { now }),
    });

const storedOps = (inputs: ScenarioAiOpInput[]) => {
    const resolved = resolveAiOps(
        content() as never,
        inputs,
        makeT('assistant')
    );

    if (!resolved.ok) throw new Error(resolved.error.message);

    return resolved.ops;
};

const store = (ops: unknown[], pageId = 'page') =>
    base.insert('aiProposal', {
        campaignId: 'camp',
        threadId: 'thread',
        pageId,
        summary: 'Edit',
        ops,
    }).id;

const page = () => base.row('scenarioPage', 'page');

const titleOf = (row: Record<string, unknown>) =>
    (row.content as ReturnType<typeof content>).sections[0].title;

const statuses = (proposalId: string, intentId: string) => ({
    proposal: base.row('aiProposal', proposalId).status,
    intent: base.row('assistantIntent', intentId).status,
});

const propose = async (
    ops: ScenarioAiOpInput[],
    caller: AssistantCaller = chat
) => {
    const out = await executor().dispatchAction(caller, {
        actionId: 'scenario.propose-edit',
        requestId: 'request',
        input: { pageId: 'page', summary: 'Edit', ops },
    });

    if (out.kind !== 'pending') throw new Error('expected a review');

    return out;
};

const touchPage = () =>
    base.db.scenarioPage.update({
        where: { id: 'page' },
        data: { subtitle: 'changed' },
    });

beforeEach(() => {
    vi.clearAllMocks();
    base = scenarioDatabase();
    Object.assign(h.prisma, base.db);
    base.insert('campaign', {
        id: 'camp',
        acquaintancesEnabled: true,
        contentVersion: 1,
    });
    base.insert('campaignMember', {
        campaignId: 'camp',
        userId: 'dm',
        role: 'dm',
    });
    base.insert('aiThread', {
        id: 'thread',
        campaignId: 'camp',
        userId: 'dm',
        executionMode: 'auto',
    });
    base.insert('apiToken', {
        id: 'token',
        campaignId: 'camp',
        userId: 'dm',
        scopes: ['scenario:write'],
        revokedAt: null,
        expiresAt: null,
        executionMode: 'auto',
    });
    base.insert('scenarioPage', {
        id: 'page',
        campaignId: 'camp',
        title: 'Palace',
        content: content(),
    });
    base.insert('slideDeck', {
        id: 'deck',
        campaignId: 'camp',
        title: 'Deck',
        scenarioPageId: 'page',
        slides: [],
        sortOrder: 0,
    });
});

describe.each([
    ['chat', chat],
    ['mcp', mcp],
])('propose-edit from %s', (channel, caller) => {
    it('waits for the DM even in auto mode and writes the page once on confirm', async () => {
        const pending = await propose([RENAME], caller);

        expect(pending).toMatchObject({
            intent: {
                actionId: 'scenario.propose-edit',
                status: 'pending',
                summary: 'Edit',
                channel,
                targets: [{ domain: 'scenario', id: 'page', name: 'Palace' }],
            },
            reviewUrl: `/campaigns/camp/dm/assistant?intent=${pending.intent.id}`,
        });
        expect(pending.intent).not.toHaveProperty('legacyProposalId');
        expect(titleOf(page())).toBe('Ball');

        const receipt = await executor().confirmIntent(
            actor,
            pending.intent.id,
            'uk'
        );

        expect(receipt).toMatchObject({
            status: 'applied',
            effectsStatus: 'complete',
            result: {
                data: { page: { id: 'page', version: 4, title: 'Palace' } },
                affected: [{ domain: 'scenario', id: 'all' }],
                warnings: [],
            },
        });
        expect(Object.keys(receipt.result?.data as object)).toEqual(['page']);
        expect(page()).toMatchObject({ version: 4 });
        expect(titleOf(page())).toBe('Masquerade');
        expect(String(page().searchText)).toContain('Masquerade');
        expect(base.rows('aiProposal')).toEqual([]);
        expect(base.rows('scenarioPageVersion')).toMatchObject([
            { pageId: 'page', createdBy: 'dm', content: content() },
        ]);
        expect(
            await executor().confirmIntent(actor, pending.intent.id, 'uk')
        ).toEqual(receipt);
        expect(page().version).toBe(4);
    });
});

describe('propose-edit', () => {
    it('touches the content version of a compendium page only on confirm', async () => {
        base.insert('compendiumEntry', {
            campaignId: 'camp',
            kind: 'scenarioPages',
            localId: 'page',
        });

        const version = () => base.row('campaign', 'camp').contentVersion;

        const { intent } = await propose([RENAME]);

        expect(version()).toBe(1);
        await executor().confirmIntent(actor, intent.id, 'uk');
        expect(version()).toBe(2);
    });

    it('creates the newcomer with the id its chips point to', async () => {
        const { intent } = await propose(NEWCOMER);

        expect(base.rows('acquaintance')).toEqual([]);
        await executor().confirmIntent(actor, intent.id, 'uk');

        const [created] = base.rows('acquaintance');

        expect(created).toMatchObject({
            campaignId: 'camp',
            kind: 'micro',
            name: 'Beatrice',
            sourcePageId: 'page',
            sourceSectionId: 's',
        });
        expect(JSON.stringify(page().content)).toContain(created.id);
        expect(JSON.stringify(page().content)).not.toContain('@ref:');
    });

    it.each([
        [
            'a chip of a foreign acquaintance',
            [
                {
                    op: 'linkMentions',
                    acquaintance: { id: 'foreign' },
                    forms: ['Beatrice'],
                },
            ] as ScenarioAiOpInput[],
            { status: 404, message: API_ERRORS.ACQUAINTANCE_NOT_FOUND },
        ],
        [
            'a page over the size limit',
            [
                {
                    op: 'addSection',
                    title: 'Big',
                    rows: Array.from({ length: 30 }, () => ({
                        story: 'x'.repeat(20_000),
                    })),
                },
            ] as ScenarioAiOpInput[],
            { status: 413, message: API_ERRORS.SCENARIO_TOO_LARGE },
        ],
    ])('%s: refused, everything rolls back', async (_name, ops, error) => {
        const { intent } = await propose(ops);

        await expect(
            executor().confirmIntent(actor, intent.id, 'uk')
        ).rejects.toMatchObject(error);
        expect(page()).toMatchObject({ version: 3, content: content() });
        expect(base.rows('scenarioPageVersion')).toEqual([]);
        expect(base.rows('aiProposal')).toEqual([]);
        expect(base.rows('assistantReceipt')).toEqual([]);
        expect(base.row('assistantIntent', intent.id).status).toBe('pending');
    });

    it('a page changed since the proposal closes it as stale', async () => {
        const { intent } = await propose([RENAME]);

        await touchPage();
        await expect(
            executor().confirmIntent(actor, intent.id, 'uk')
        ).rejects.toMatchObject({ status: 409 });
        expect(base.row('assistantIntent', intent.id).status).toBe('stale');
        expect(titleOf(page())).toBe('Ball');
    });

    it('a rejected proposal cannot be confirmed', async () => {
        const { intent } = await propose([RENAME]);

        expect(
            await executor().rejectIntent(chat, intent.id)
        ).toMatchObject({ id: intent.id, status: 'rejected' });
        await expect(
            executor().confirmIntent(actor, intent.id, 'uk')
        ).rejects.toMatchObject({ status: 409 });
        expect(titleOf(page())).toBe('Ball');
    });
});

describe('a stored proposal in the review queue', () => {
    it('confirm applies it with a receipt', async () => {
        const id = store(storedOps([RENAME]));

        const intent = await linkLegacyProposal(chat, id);

        expect(intent).toMatchObject({
            actionId: 'scenario.legacy-proposal',
            legacyProposalId: id,
            summary: 'Edit',
            status: 'pending',
            channel: 'chat',
        });

        const receipt = await executor().confirmIntent(actor, intent.id, 'uk');

        expect(receipt).toMatchObject({
            status: 'applied',
            effectsStatus: 'complete',
            result: { data: { page: { id: 'page', version: 4 } } },
        });
        expect(statuses(id, intent.id)).toEqual({
            proposal: 'applied',
            intent: 'applied',
        });
        expect(base.row('aiProposal', id).appliedVersion).toBe(4);
        expect(base.rows('assistantReceipt')).toHaveLength(1);
        expect(titleOf(page())).toBe('Masquerade');
    });

    it('a slide goes to its deck', async () => {
        const id = store([SLIDE]);

        const intent = await linkLegacyProposal(chat, id);

        const receipt = await executor().confirmIntent(actor, intent.id, 'uk');

        expect(receipt.result?.data).toMatchObject({
            deck: { id: 'deck', slides: [SLIDE.slide] },
        });
        expect(base.row('aiProposal', id)).toMatchObject({
            status: 'applied',
            appliedVersion: null,
        });
        expect(page().version).toBe(3);
    });

    it('a changed page makes both records stale, reject then closes both', async () => {
        const id = store(storedOps([RENAME]));

        const intent = await linkLegacyProposal(chat, id);

        await touchPage();
        await expect(
            executor().confirmIntent(actor, intent.id, 'uk')
        ).rejects.toMatchObject({ status: 409 });
        expect(statuses(id, intent.id)).toEqual({
            proposal: 'stale',
            intent: 'stale',
        });

        await executor().rejectIntent(chat, intent.id);
        expect(statuses(id, intent.id)).toEqual({
            proposal: 'rejected',
            intent: 'rejected',
        });
    });

    it('a refusal of the writer leaves both pending, so the DM can retry', async () => {
        const id = store(storedOps(NEWCOMER));

        const intent = await linkLegacyProposal(chat, id);

        base.row('campaign', 'camp').acquaintancesEnabled = false;
        await expect(
            executor().confirmIntent(actor, intent.id, 'uk')
        ).rejects.toMatchObject({
            status: 403,
            message: API_ERRORS.ACQUAINTANCES_DISABLED,
        });
        expect(statuses(id, intent.id)).toEqual({
            proposal: 'pending',
            intent: 'pending',
        });

        base.row('campaign', 'camp').acquaintancesEnabled = true;
        await executor().confirmIntent(actor, intent.id, 'uk');
        expect(statuses(id, intent.id)).toEqual({
            proposal: 'applied',
            intent: 'applied',
        });
    });

    it('reject closes the proposal and removes its unused slide file', async () => {
        const id = store([SLIDE]);

        const intent = await linkLegacyProposal(chat, id);

        expect(
            await executor().rejectIntent(chat, intent.id)
        ).toMatchObject({ status: 'rejected', legacyProposalId: id });
        expect(statuses(id, intent.id)).toEqual({
            proposal: 'rejected',
            intent: 'rejected',
        });
        await vi.waitFor(() =>
            expect(h.removeFiles).toHaveBeenCalledWith('camp', [
                SLIDE.slide.imageUrl,
            ])
        );
    });

    it('an expired intent still rejects the proposal', async () => {
        const id = store(storedOps([RENAME]));

        const intent = await linkLegacyProposal(chat, id);

        await expect(
            executor(() => new Date(Date.now() + 3_600_000)).confirmIntent(
                actor,
                intent.id,
                'uk'
            )
        ).rejects.toMatchObject({ status: 409 });
        expect(statuses(id, intent.id)).toEqual({
            proposal: 'pending',
            intent: 'expired',
        });

        await executor().rejectIntent(chat, intent.id);
        expect(statuses(id, intent.id)).toEqual({
            proposal: 'rejected',
            intent: 'rejected',
        });
    });
});

describe('a stored proposal applied from its page', () => {
    it('without an intent: the page is written, no receipt appears', async () => {
        const id = store(storedOps([RENAME]));

        expect(
            await applyProposal('camp', 'dm', id, undefined, 'uk')
        ).toMatchObject({ ok: true, page: { id: 'page', version: 4 } });
        expect(base.row('aiProposal', id)).toMatchObject({
            status: 'applied',
            appliedVersion: 4,
        });
        expect(base.rows('assistantReceipt')).toEqual([]);
        expect(await applyProposal('camp', 'dm', id)).toEqual({
            ok: false,
            status: 409,
            error: API_ERRORS.AI_PROPOSAL_DONE,
        });
        expect(page().version).toBe(4);
    });

    it('with an intent: the intent is applied too, confirm returns its receipt', async () => {
        const id = store(storedOps([RENAME]));

        const intent = await linkLegacyProposal(chat, id);

        const { requestHash, originKey, requestId } = base.row(
            'assistantIntent',
            intent.id
        );

        await applyProposal('camp', 'dm', id, undefined, 'uk');
        expect(statuses(id, intent.id)).toEqual({
            proposal: 'applied',
            intent: 'applied',
        });
        expect(base.rows('assistantReceipt')).toMatchObject([
            {
                intentId: intent.id,
                campaignId: 'camp',
                userId: 'dm',
                originTokenId: null,
                actionId: 'scenario.legacy-proposal',
                status: 'applied',
                effects: { items: [], completed: [] },
                effectsStatus: 'complete',
                requestHash,
                originKey,
                requestId,
            },
        ]);
        expect(
            await executor().confirmIntent(actor, intent.id, 'uk')
        ).toMatchObject({
            status: 'applied',
            result: { data: { page: { version: 4 } } },
        });
        expect(page().version).toBe(4);
    });

    it.each([
        ['of another DM', { userId: 'other' }],
        ['of another DM and expired', { userId: 'other', status: 'expired' }],
        ['rejected', { status: 'rejected' }],
        ['executed', { status: 'applied' }],
        ['cancelled', { status: 'cancelled' }],
        ['running', { status: 'executing' }],
        ['failed', { status: 'failed' }],
    ])('an intent %s blocks it', async (_name, patch) => {
        const id = store(storedOps([RENAME]));

        const intent = await linkLegacyProposal(chat, id);

        Object.assign(base.row('assistantIntent', intent.id), patch);
        expect(await applyProposal('camp', 'dm', id)).toEqual({
            ok: false,
            status: 409,
            error: API_ERRORS.AI_PROPOSAL_DONE,
        });
        expect(base.row('aiProposal', id).status).toBe('pending');
        expect(titleOf(page())).toBe('Ball');
    });

    it.each([
        ['past its time', { expiresAt: new Date(0) }],
        ['swept as expired', { status: 'expired', expiresAt: new Date(0) }],
        [
            'expired and cleared',
            {
                status: 'expired',
                expiresAt: new Date(0),
                expected: null,
                redactedAt: new Date(0),
            },
        ],
    ])('an intent %s does not block the click, once', async (_name, patch) => {
        const id = store(storedOps([RENAME]));

        const intent = await linkLegacyProposal(chat, id);

        Object.assign(base.row('assistantIntent', intent.id), patch);
        expect(await applyProposal('camp', 'dm', id)).toMatchObject({
            ok: true,
            page: { version: 4 },
        });
        expect(statuses(id, intent.id)).toEqual({
            proposal: 'applied',
            intent: 'applied',
        });
        expect(await applyProposal('camp', 'dm', id)).toEqual({
            ok: false,
            status: 409,
            error: API_ERRORS.AI_PROPOSAL_DONE,
        });
        await executor().confirmIntent(actor, intent.id, 'uk');
        expect(page().version).toBe(4);
        expect(base.rows('assistantReceipt')).toHaveLength(1);
    });

    it('an expired intent over a changed page is stale', async () => {
        const id = store(storedOps([RENAME]));

        const intent = await linkLegacyProposal(chat, id);

        base.row('assistantIntent', intent.id).status = 'expired';
        await touchPage();
        expect(await applyProposal('camp', 'dm', id)).toEqual({
            ok: false,
            status: 409,
            error: API_ERRORS.AI_PROPOSAL_STALE,
        });
        expect(statuses(id, intent.id)).toEqual({
            proposal: 'stale',
            intent: 'stale',
        });
    });

    it('a page changed since the intent makes both stale', async () => {
        const id = store(storedOps([RENAME]));

        const intent = await linkLegacyProposal(chat, id);

        await touchPage();
        expect(await applyProposal('camp', 'dm', id)).toEqual({
            ok: false,
            status: 409,
            error: API_ERRORS.AI_PROPOSAL_STALE,
        });
        expect(statuses(id, intent.id)).toEqual({
            proposal: 'stale',
            intent: 'stale',
        });
    });

    it('another text in the row makes it stale', async () => {
        const id = store(storedOps([RENAME]));

        await base.db.scenarioPage.update({
            where: { id: 'page' },
            data: {
                content: {
                    legend: [],
                    sections: [{ ...content().sections[0], title: 'Other' }],
                },
            },
        });
        expect(await applyProposal('camp', 'dm', id)).toEqual({
            ok: false,
            status: 409,
            error: API_ERRORS.AI_PROPOSAL_STALE,
        });
        expect(base.row('aiProposal', id).status).toBe('stale');
        expect(page().version).toBe(3);
    });

    it('reject closes the intent as well', async () => {
        const id = store(storedOps([RENAME]));

        const intent = await linkLegacyProposal(chat, id);

        expect(await rejectProposal('camp', id)).toMatchObject({
            id,
            status: 'rejected',
        });
        expect(statuses(id, intent.id)).toEqual({
            proposal: 'rejected',
            intent: 'rejected',
        });
        expect(await rejectProposal('camp', id)).toBeNull();
    });
});
