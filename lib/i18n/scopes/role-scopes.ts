import { PACKS, type RouteKey, routeNamespaces } from './route-scopes';
import {
    systemPackScope,
    systemScope,
    type SystemScopeInput,
    type SystemScopeSlot,
} from './system-scope';

import type { Namespace } from '@/lib/i18n/config';
import type { PackKey } from '@/lib/utils/rules/systems/meta';

/** The player hero card reads only the stats/rolls part of the sheet pack */
const HERO_CARD_KEEP: readonly Namespace[] = [
    'characterProfile',
    'rest',
    'skills',
];

const HERO_CARD_DROP = (PACKS.characterSheet as readonly Namespace[]).filter(
    (ns) => !HERO_CARD_KEEP.includes(ns)
);

interface RoleScopeConfig {
    packs: readonly PackKey[];
    drop: readonly Namespace[];
    systemPage?: SystemScopeSlot;
}

export const ROLE_SCOPES = {
    '[id]': {
        player: {
            packs: ['characterSheet', 'abilityDisplay'],
            drop: HERO_CARD_DROP,
            systemPage: 'dashboard',
        },
    },
} as const satisfies Partial<Record<RouteKey, Record<string, RoleScopeConfig>>>;

export type RoleScopeRoute = keyof typeof ROLE_SCOPES;

export type RoleOf<R extends RoleScopeRoute> = keyof (typeof ROLE_SCOPES)[R];

/** Namespaces a role adds on top of its route scope */
export function roleNamespaces<R extends RoleScopeRoute>(
    route: R,
    role: RoleOf<R>,
    system: SystemScopeInput | null
): readonly Namespace[] {
    const scope = (ROLE_SCOPES[route] as Record<string, RoleScopeConfig>)[
        role as string
    ];

    const drop = new Set<Namespace>(scope.drop);

    const have = new Set<Namespace>(routeNamespaces(route, system));

    return [
        ...new Set<Namespace>([
            ...scope.packs
                .flatMap((pack) => PACKS[pack] as readonly Namespace[])
                .filter((ns) => !drop.has(ns)),
            ...scope.packs.flatMap((pack) => systemPackScope(system, pack)),
            ...(scope.systemPage ? systemScope(system, scope.systemPage) : []),
        ]),
    ].filter((ns) => !have.has(ns));
}
