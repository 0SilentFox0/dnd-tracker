import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { LOCALES } from '@/lib/i18n/config';
import { loadMessages } from '@/lib/i18n/scopes/messages';
import { type RouteKey, routeNamespaces } from '@/lib/i18n/scopes/route-scopes';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { SYSTEM_META } from '@/lib/utils/rules/systems/meta';

const BATTLES: RouteKey = '[id]/battles';

const at = (tree: unknown, path: string) =>
    path
        .split('.')
        .reduce<unknown>(
            (node, part) => (node as Record<string, unknown>)?.[part],
            tree
        );

describe('names of the acts a price may be put on', () => {
    it.each(
        SYSTEM_META.flatMap((meta) => meta.keys.map((key) => key as string))
    )('%s: every label resolves in the battle scope', async (key) => {
        const system = { key } as Parameters<typeof ruleSystemOf>[0]['system'];

        const uses = ruleSystemOf({ system }).combat.actionUses ?? [];

        for (const locale of LOCALES) {
            const messages = await loadMessages(
                locale,
                routeNamespaces(BATTLES, { key })
            );

            for (const { label } of uses)
                expect(at(messages, label), `${locale} ${label}`).toEqual(
                    expect.any(String)
                );
        }
    });
});
