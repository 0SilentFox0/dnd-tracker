import { describe, expect, it, vi } from 'vitest';
import * as preloadedModule2 from 'zod';

import * as preloadedModule0 from '@/lib/ai/tools';
import * as preloadedModule1 from '@/lib/ai/tools/define';
import { AI_LIMITS, READ_ONLY_API_TOKEN_SCOPES } from '@/lib/constants/platform/ai';
import { fakeModule } from '@/lib/test/fake-modules';

fakeModule('@/lib/db', () => ({ prisma: {} }));

describe('AI tool registry', () => {
    it('імена унікальні, snake_case, є опис', async () => {
        const { AI_TOOLS } = preloadedModule0;

        const names = AI_TOOLS.map((t) => t.name);

        expect(new Set(names).size).toBe(names.length);
        names.forEach((n) => expect(n).toMatch(/^[a-z][a-z_]+$/));
        AI_TOOLS.forEach((t) =>
            expect(t.description.length).toBeGreaterThan(20)
        );
    });

    it('title and description are English (no Cyrillic)', async () => {
        const { AI_TOOLS } = preloadedModule0;

        AI_TOOLS.forEach((t) =>
            expect(`${t.title} ${t.description}`).not.toMatch(
                /\p{Script=Cyrillic}/u
            )
        );
    });

    it('кожен інструмент має scopes; наявні — read-scopes каталогу', async () => {
        const { AI_TOOLS, toolsFor } = preloadedModule0;

        for (const t of AI_TOOLS) expect(t.scopes.length).toBeGreaterThan(0);
        expect(AI_TOOLS.some((t) => t.scopes.includes('ai'))).toBe(false);
        expect(toolsFor(['content:read']).map((t) => t.name)).toContain(
            'search_reference'
        );
    });

    it('content:read не бачить сценарних інструментів', async () => {
        const { toolsFor } = preloadedModule0;

        expect(
            toolsFor(['content:read']).some(
                (t) => t.name === 'read_scenario_page'
            )
        ).toBe(false);
    });

    it('world tools are least-privilege and do not appear for pre-existing grants', () => {
        const { toolsFor } = preloadedModule0;

        expect(
            toolsFor(['ai']).some((tool) => tool.name.startsWith('world_'))
        ).toBe(false);
        expect(
            toolsFor(['content:read']).some((tool) =>
                tool.name.startsWith('world_')
            )
        ).toBe(false);
        expect(
            toolsFor(['world:read'])
                .filter((tool) => tool.name.startsWith('world_'))
                .map((tool) => tool.name)
        ).toEqual(['world_maps_list', 'world_map_get', 'world_travel_log']);
        expect(
            toolsFor(['world:write'])
                .filter((tool) => tool.name.startsWith('world_'))
                .map((tool) => tool.name)
        ).toEqual(['world_maps_list', 'world_map_get', 'world_travel_log']);
    });

    it('toAiSdkTools і registerMcpTools покривають усі інструменти', async () => {
        const { AI_TOOLS, registerMcpTools, toAiSdkTools, toolsFor } =
            preloadedModule0;

        const ctx = {
            campaignId: 'c',
            userId: 'u',
            scopes: [
                'campaign:read',
                'characters:read',
                'battles:read',
                'content:write',
                'scenario:write',
                'show:write',
                'world:write',
            ] as const,
            threadId: null,
            locale: 'uk' as const,
        };

        const chatCtx = { ...ctx, scopes: ['scenario:read'] as const };

        expect(Object.keys(toAiSdkTools(chatCtx)).sort()).toEqual(
            toolsFor(['scenario:read'])
                .map((t) => t.name)
                .sort()
        );
        expect(
            Object.keys(toAiSdkTools(chatCtx)).some((n) =>
                n.startsWith('content_')
            )
        ).toBe(false);

        const registerTool = vi.fn();

        registerMcpTools({ registerTool } as never, toolsFor(ctx.scopes), ctx);
        expect(registerTool.mock.calls.map((c) => c[0]).sort()).toEqual(
            AI_TOOLS.map((t) => t.name).sort()
        );
    });

    it('runTool: AiToolError → текст, обрізання довгих результатів', async () => {
        const { AiToolError, clip, defineTool, runTool } = preloadedModule1;

        const { z } = preloadedModule2;

        const failing = defineTool({
            name: 'x',
            scopes: ['ai'],
            title: 'x',
            description: 'x',
            input: z.object({}),
            handler: async () => {
                throw new AiToolError('нема');
            },
        });

        expect(
            await runTool(
                failing,
                {
                    campaignId: 'c',
                    userId: 'u',
                    scopes: ['ai'] as const,
                    threadId: null,
                    locale: 'uk' as const,
                },
                {}
            )
        ).toContain('"message":"нема"');
        expect(clip('a'.repeat(AI_LIMITS.toolResultChars + 500))).toMatch(/…\[truncated\]$/);
    });

    it('runTool: невідома помилка → загальний текст для будь-якого інструмента', async () => {
        const { defineTool, runTool } = preloadedModule1;

        const { z } = preloadedModule2;

        const spy = vi
            .spyOn(console, 'error')
            .mockImplementation(() => undefined);

        const boom = defineTool({
            name: 'boom',
            scopes: ['ai'],
            title: 't',
            description: 'd',
            input: z.object({}),
            handler: async () => {
                throw new Error('secret prisma');
            },
        });

        const text = await runTool(
            boom,
            {
                campaignId: 'c',
                userId: 'u',
                scopes: ['ai'] as const,
                threadId: null,
                locale: 'uk' as const,
            },
            {}
        );

        expect(JSON.parse(text)).toMatchObject({
            version: 2,
            kind: 'error',
            error: { status: 500 },
        });
        expect(text).not.toContain('secret');
        expect(spy).toHaveBeenCalled();
        spy.mockRestore();
    });

    it('propose_scene_slide is not registered', () => {
        expect(
            preloadedModule0.AI_TOOLS.some(
                (t) => t.name === 'propose_scene_slide'
            )
        ).toBe(false);
    });

    it('every input is an object schema that serializes to JSON Schema', () => {
        for (const t of preloadedModule0.AI_TOOLS) {
            expect(t.input, t.name).toBeInstanceOf(
                preloadedModule2.z.ZodObject
            );

            const schema = preloadedModule2.z.toJSONSchema(t.input, {
                io: 'input',
            });

            expect(schema.type, t.name).toBe('object');
            expect(() => JSON.stringify(schema), t.name).not.toThrow();
        }
    });

    it('annotations follow effect and scopes', () => {
        const { AI_TOOLS } = preloadedModule0;

        const { toolAnnotations } = preloadedModule1;

        const byName = (n: string) =>
            toolAnnotations(
                AI_TOOLS.find((t) => t.name === n) ?? expect.unreachable(n)
            );

        expect(byName('get_party')).toMatchObject({
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
        });
        expect(byName('assistant_read').readOnlyHint).toBe(true);
        expect(byName('assistant_status').readOnlyHint).toBe(true);
        expect(byName('propose_scenario_edit')).toMatchObject({
            readOnlyHint: false,
        });
        expect(byName('assistant_action').destructiveHint).toBe(true);
    });

    it('read-only (demo) scopes do not expose write-only tools', () => {
        const names = preloadedModule0
            .toolsFor(READ_ONLY_API_TOKEN_SCOPES)
            .map((t) => t.name);

        expect(names).toContain('content_list');
        for (const write of [
            'content_create',
            'content_update',
            'content_delete',
            'content_import',
            'update_rules',
            'save_skill_tree',
            'source_apply',
            'world_action',
            'propose_scenario_edit',
        ])
            expect(names).not.toContain(write);
    });

    it('registerMcpTools passes annotations', () => {
        const registerTool = vi.fn();

        const [def] = preloadedModule0.toolsFor(['content:read']);

        preloadedModule0.registerMcpTools({ registerTool } as never, [def], {
            campaignId: 'c',
            userId: 'u',
            scopes: ['content:read'] as const,
            threadId: null,
            locale: 'uk' as const,
        });
        expect(registerTool.mock.calls[0][1].annotations).toMatchObject({
            readOnlyHint: true,
        });
    });
});
