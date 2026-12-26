import { describe, expect, it, vi } from 'vitest';

import { executorDatabase } from './fixtures/executor-db';

import { createContentOperationActions } from '@/lib/server/assistant/actions/content/operations';
import { createActionCatalog } from '@/lib/server/assistant/catalog';
import { createAssistantExecutor } from '@/lib/server/assistant/execution/execute';
import type { AssistantCaller } from '@/lib/server/assistant/types';

const caller: AssistantCaller = {
    actor: {
        campaignId: 'campaign',
        userId: 'dm',
        isDM: true,
        via: 'session',
        scopes: null,
    },
    channel: 'chat',
    tokenId: null,
    threadId: 'thread',
    locale: 'en',
};

describe('links brought by source rows in auto', () => {
    const OLD = 'https://old.example/a.png';

    const NEW = 'https://new.example/b.png';

    const row = (name: string, before: unknown, after: unknown, held?: unknown) => ({
        scope: 'units',
        key: name,
        name,
        status: before ? 'updated' : 'new',
        before,
        after,
        ...(held !== undefined && { held }),
    });

    async function run(
        actionId: 'source.apply' | 'source.apply-safe',
        items: Array<ReturnType<typeof row>>,
        credits: { before: string | null; after: string | null } = {
            before: null,
            after: null,
        }
    ) {
        const { db, state } = executorDatabase();

        db.aiThread.findFirst = vi.fn(async () => ({
            executionMode: 'auto',
        })) as never;

        const sourcePreview = vi.fn(async () => ({
            sourceId: 'source',
            items,
            autoAdded: [],
            credits,
        }));

        const executor = createAssistantExecutor({
            db,
            catalog: createActionCatalog(
                createContentOperationActions({
                    guard: async (_id, fn) => fn(),
                    snapshot: async () => ({ campaign: { credits: NEW } }),
                    sourcePreview,
                    invoke: async () => ({ ok: true }),
                })
            ),
        });

        const result = await executor.dispatchAction(caller, {
            actionId,
            requestId: 'links',
            input: actionId === 'source.apply' ? { body: { apply: [] } } : {},
        });

        return { result, sourcePreview, intents: [...state.intents.values()] };
    }

    const asked = (links: string[]) => ({
        kind: 'pending',
        confirmation: { reasons: ['new-link'], links, linkCount: links.length },
    });

    it.each(['source.apply', 'source.apply-safe'] as const)(
        '%s runs at once while the rows bring no new link',
        async (actionId) => {
            const { result } = await run(actionId, [
                row('Goblin', { avatar: OLD }, { avatar: OLD, hp: 2 }),
                row('Orc', null, { name: 'Orc' }),
                row('Elf', null, { avatar: OLD }, { avatar: OLD }),
            ]);

            expect(result).toMatchObject({ kind: 'result' });
        }
    );

    it.each([
        ['source.apply', 'rules'],
        ['source.apply', 'settings'],
        ['source.apply-safe', 'rules'],
        ['source.apply-safe', 'settings'],
    ] as const)('%s asks before it changes campaign %s', async (actionId, scope) => {
        const { result, intents } = await run(actionId, [
            row('Goblin', { hp: 1 }, { hp: 2 }),
            { ...row('criticals', { critOn: 20 }, { critOn: 19 }), scope },
        ]);

        expect(result).toMatchObject({
            kind: 'pending',
            confirmation: { reasons: ['campaign-settings'], linkCount: 0 },
        });
        expect(JSON.stringify(intents)).not.toContain('changesRules');
    });

    it.each(['source.apply', 'source.apply-safe'] as const)(
        '%s asks for a link the same row does not hold yet',
        async (actionId) => {
            expect(
                (await run(actionId, [row('Orc', null, { avatar: NEW })])).result
            ).toMatchObject(asked([NEW]));
            // the link of another row in the same selection is not its own
            expect(
                (
                    await run(actionId, [
                        row('Goblin', { avatar: OLD }, { avatar: OLD }),
                        row('Orc', { avatar: null }, { avatar: OLD }),
                    ])
                ).result
            ).toMatchObject(asked([OLD]));
        }
    );

    it('new credits with a link ask too', async () => {
        const credits = { before: 'Art', after: `Art: ${NEW}` };

        expect((await run('source.apply', [], credits)).result).toMatchObject(
            asked([NEW])
        );
    });

    it('a safe apply reads the safe selection and stores no rows', async () => {
        const { sourcePreview, intents } = await run('source.apply-safe', [
            row('Orc', null, { avatar: NEW }),
        ]);

        expect(sourcePreview).toHaveBeenCalledWith(caller.actor, 'safe');
        expect(JSON.stringify(intents[0].preview)).not.toContain('"Orc"');
    });
});

it('a unit import in auto asks for a link that only another record holds', async () => {
    const { db } = executorDatabase();

    db.aiThread.findFirst = vi.fn(async () => ({
        executionMode: 'auto',
    })) as never;

    const link = 'https://out.example/a.png';

    const executor = createAssistantExecutor({
        db,
        catalog: createActionCatalog(
            createContentOperationActions({
                guard: async (_id, fn) => fn(),
                snapshot: async () => ({
                    tables: { races: [{ id: 'r', icon: link }] },
                }),
                importLinks: async () => [link],
                invoke: async () => ({ imported: 1 }),
            })
        ),
    });

    expect(
        await executor.dispatchAction(caller, {
            actionId: 'units.import',
            requestId: 'units',
            input: { body: { units: [] } },
        })
    ).toMatchObject({
        kind: 'pending',
        confirmation: { reasons: ['new-link'], links: [link] },
    });
});
