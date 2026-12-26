import { describe, expect, it } from 'vitest';

import { isExempt, isSystemReadAllowed } from '../test/route-scope-allow';
import {
    ALWAYS_CORE,
    ENTRIES,
    GRAPHS,
    PAGES,
    renderedSlots,
    ROLE_GRAPHS,
    systemReads,
} from '../test/system-reads';

import {
    roleNamespaces,
    type RoleScopeRoute,
} from '@/lib/i18n/scopes/role-scopes';
import { type RouteKey, routeNamespaces } from '@/lib/i18n/scopes/route-scopes';

describe('system UI reads only namespaces in its route scope', () => {
    it('a hero part counts only on pages that read this part', () => {
        const heroParts = (page: string) =>
            [...renderedSlots(page, ['d20']).keys()].filter((slot) =>
                slot.startsWith('d20.hero.')
            );

        expect(
            heroParts('app/(app)/campaigns/[id]/dm/races/[raceId]/page.tsx')
        ).toEqual(['d20.hero.RaceFormTabs']);
        expect(
            heroParts('app/(app)/campaigns/[id]/character/page.tsx')
        ).toEqual(
            expect.arrayContaining(['d20.hero.PathTab', 'd20.hero.LevelUp'])
        );
    });

    for (const { key, moduleIds } of ENTRIES) {
        it.each(PAGES)(`%s (${key})`, (page) => {
            const g = GRAPHS.get(page)!;

            const scope = new Set<string>([
                ...ALWAYS_CORE,
                ...g.declaredRoutes.flatMap((r) =>
                    routeNamespaces(r as RouteKey, { key })
                ),
            ]);

            const bad = systemReads(page, moduleIds)
                .filter(
                    (u) =>
                        !scope.has(u.ns) &&
                        !isSystemReadAllowed(u.ns, u.file) &&
                        (u.kind === 'hook' ||
                            u.kind === 'server' ||
                            !isExempt(u.file, page))
                )
                .map((u) => `${u.ns} (${u.kind}) in ${u.file} via ${u.slot}`);

            expect([...new Set(bad)].sort(), `${page} [${key}]`).toEqual([]);
        });
    }

    for (const { key, moduleIds } of ENTRIES) {
        it.each(ROLE_GRAPHS.map((g) => [`${g.route}:${g.role}`, g] as const))(
            `role %s (${key})`,
            (_name, g) => {
                const route = g.route as RoleScopeRoute;

                const scope = new Set<string>([
                    ...ALWAYS_CORE,
                    ...routeNamespaces(route, { key }),
                    ...roleNamespaces(route, g.role as never, { key }),
                ]);

                const bad = systemReads(g.file, moduleIds, g.files)
                    .filter(
                        (u) =>
                            !scope.has(u.ns) &&
                            !isSystemReadAllowed(u.ns, u.file) &&
                            (u.kind === 'hook' ||
                                u.kind === 'server' ||
                                !isExempt(u.file, g.file))
                    )
                    .map(
                        (u) => `${u.ns} (${u.kind}) in ${u.file} via ${u.slot}`
                    );

                expect([...new Set(bad)].sort()).toEqual([]);
            }
        );
    }
});
