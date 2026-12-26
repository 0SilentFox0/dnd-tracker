import { describe, expect, it } from 'vitest';

import type { Namespace } from '../config';
import { routeGraph } from '../test/route-namespaces';
import { isExempt } from '../test/route-scope-allow';

import { loadMessages } from '@/lib/i18n/scopes/messages';
import { CAMPAIGN_BASE, type RouteKey, routeNamespaces } from '@/lib/i18n/scopes/route-scopes';
import { ROOT_NAMESPACES } from '@/lib/i18n/scopes/scopes';

const BASE = 'app/(app)/campaigns/[id]/dm';

const UNREAD = [
    'characterProfile',
    'rest',
    'races',
    'feats',
    'backgrounds',
    'skills',
    'artifacts',
    'contentImport',
    'contentCopy',
] as const;

// a system slot (UnitStatsFields) reads characterProfile
const UNIT_DROPPED = [...UNREAD.filter((ns) => ns !== 'characterProfile'), 'editors'];

const ROUTES = [
    { page: `${BASE}/spells/[spellId]/edit/page.tsx`, dropped: UNREAD },
    { page: `${BASE}/spells/new/page.tsx`, dropped: UNREAD },
    { page: `${BASE}/units/[unitId]/edit/page.tsx`, dropped: UNIT_DROPPED },
    { page: `${BASE}/units/new/page.tsx`, dropped: UNIT_DROPPED },
];

const scopeOf = (declared: readonly string[]) =>
    new Set<string>([
        ...CAMPAIGN_BASE,
        ...ROOT_NAMESPACES,
        'whatsNew',
        'demoTours',
        ...declared.flatMap((r) => routeNamespaces(r as RouteKey, null)),
    ]);

describe.each(ROUTES)('edit route $page', ({ page, dropped }) => {
    const graph = routeGraph(page);

    const scope = scopeOf(graph.declaredRoutes);

    it('declares its own scope without inheriting list or view layouts', () => {
        expect(graph.declaredRoutes).toHaveLength(1);
    });

    it('loads every namespace its subtree reads', () => {
        const missing = graph.uses.filter(
            (u) =>
                !scope.has(u.ns) &&
                (u.kind === 'hook' || u.kind === 'server' || !isExempt(u.file, page))
        );

        expect(missing.map((u) => `${u.ns} in ${u.file}`)).toEqual([]);
    });

    it('does not load the unread namespaces', async () => {
        for (const ns of dropped) expect(scope.has(ns), ns).toBe(false);

        const messages = await loadMessages('uk', [...scope] as Namespace[]);

        for (const ns of dropped) expect(messages, ns).not.toHaveProperty(ns);
    });

    it('no reader of a dropped namespace is reachable', () => {
        const read = new Set(graph.uses.map((u) => u.ns));

        for (const ns of dropped) expect(read.has(ns), ns).toBe(false);
    });
});
