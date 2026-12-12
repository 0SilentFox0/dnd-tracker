import {
    type DashboardContext,
    dashboardHiddenKeys,
    type DashboardSection,
    dmDashboardSectionsFor,
    PLAYER_DASHBOARD_SECTIONS,
    playerLibrarySectionsFor,
} from '@/lib/constants/campaign-dashboard';

export type RailGroupId = 'game' | 'heroes' | 'libraries';

export interface RailLeaf {
    key: string;
    href: string;
}

export interface RailFlyout {
    key: 'character' | 'itemsMagic';
    items: RailLeaf[];
}

export type RailEntry = RailLeaf | RailFlyout;

export interface RailGroup {
    id: RailGroupId;
    entries: RailEntry[];
}

export const isFlyout = (e: RailEntry): e is RailFlyout => 'items' in e;

const DM_GAME_ORDER = [
    'overview',
    'scenario',
    'battles',
    'world',
    'show',
    'music',
    'graph',
    'acquaintances',
    'ai',
    'journal',
];

const PLAYER_GAME_ORDER = [
    'overview',
    'battle',
    'player-world',
    'player-show',
    'acquaintances',
    'journal',
];

export function campaignRailGroups({
    id,
    isDM,
    context,
    activeBattleId,
    hasWorld,
    acquaintancesEnabled,
    demoCopy,
}: {
    id: string;
    isDM: boolean;
    context: DashboardContext;
    activeBattleId?: string;
    hasWorld: boolean;
    acquaintancesEnabled: boolean;
    demoCopy: boolean;
}): RailGroup[] {
    const hidden = new Set(
        dashboardHiddenKeys({ isDM, hasWorld, acquaintancesEnabled, demoCopy })
    );

    const leafOf = (s: DashboardSection): RailLeaf => ({
        key: s.key,
        href: s.href(id),
    });

    const available = new Map<string, RailLeaf>();

    const add = (leaf: RailLeaf) => {
        if (!hidden.has(leaf.key)) available.set(leaf.key, leaf);
    };

    add({ key: 'overview', href: `/campaigns/${id}` });
    add({ key: 'journal', href: `/campaigns/${id}/journal` });

    const libraries: DashboardSection[] = [];

    let heroes: RailLeaf | undefined;

    if (isDM) {
        add({ key: 'world', href: `/campaigns/${id}/dm/world` });

        for (const s of dmDashboardSectionsFor(context)) {
            if (s.group === 'libraries') libraries.push(s);
            else if (s.group === 'heroes') heroes = leafOf(s);
            else add(leafOf(s));
        }
    } else {
        if (activeBattleId) {
            add({
                key: 'battle',
                href: `/campaigns/${id}/battles/${activeBattleId}`,
            });
        }

        for (const s of PLAYER_DASHBOARD_SECTIONS) {
            if (s.key === 'my-character') heroes = leafOf(s);
            else add(leafOf(s));
        }

        for (const s of playerLibrarySectionsFor(context)) {
            libraries.push(s);
        }
    }

    const game = (isDM ? DM_GAME_ORDER : PLAYER_GAME_ORDER).flatMap((key) => {
        const leaf = available.get(key);

        return leaf ? [leaf] : [];
    });

    const inFlyout = (name: RailFlyout['key']) =>
        libraries.filter((s) => s.flyout === name).map(leafOf);

    const flyout = (key: RailFlyout['key'], items: RailLeaf[]): RailEntry[] => {
        if (items.length === 0) return [];

        if (items.length === 1) return items;

        return [{ key, items }];
    };

    const libraryEntries: RailEntry[] = [
        ...flyout('character', inFlyout('character')),
        ...flyout('itemsMagic', inFlyout('itemsMagic')),
        ...libraries.filter((s) => !s.flyout).map(leafOf),
    ];

    const groups: RailGroup[] = [
        { id: 'game', entries: game },
        { id: 'heroes', entries: heroes ? [heroes] : [] },
        { id: 'libraries', entries: libraryEntries },
    ];

    return groups.filter((g) => g.entries.length > 0);
}

export const railLeaves = (groups: RailGroup[]): RailLeaf[] =>
    groups.flatMap((g) =>
        g.entries.flatMap((e) => (isFlyout(e) ? e.items : [e]))
    );

export const railKeys = (groups: RailGroup[]): string[] =>
    groups.flatMap((g) =>
        g.entries.flatMap((e) =>
            isFlyout(e) ? [e.key, ...e.items.map((i) => i.key)] : [e.key]
        )
    );

const trimSlash = (p: string) => (p.length > 1 ? p.replace(/\/+$/, '') : p);

export function activeRailKey(
    pathname: string,
    groups: RailGroup[]
): string | null {
    const path = trimSlash(pathname);

    let best: RailLeaf | null = null;

    for (const leaf of railLeaves(groups)) {
        const matches =
            leaf.key === 'overview'
                ? path === leaf.href
                : path === leaf.href || path.startsWith(`${leaf.href}/`);

        if (matches && (!best || leaf.href.length > best.href.length)) {
            best = leaf;
        }
    }

    return best?.key ?? null;
}
