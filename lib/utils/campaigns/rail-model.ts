import {
    type DashboardContext,
    dashboardHiddenKeys,
    type DashboardSection,
    dmRailSectionsFor,
    PLAYER_DASHBOARD_SECTIONS,
    playerLibrarySectionsFor,
} from '@/lib/constants/campaign/dashboard';

export type RailGroupId = 'game' | 'libraries' | 'extras';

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

const DM_CORE_ORDER = [
    'overview',
    'characters',
    'battles',
    'world',
    'scenario',
    'journal',
];

const DM_EXTRA_ORDER = ['show', 'music', 'acquaintances', 'graph', 'ai'];

const PLAYER_CORE_ORDER = [
    'overview',
    'battle',
    'my-character',
    'player-world',
    'journal',
];

const PLAYER_EXTRA_ORDER = ['player-show', 'acquaintances', 'rule-book'];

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

    if (isDM) {
        add({ key: 'world', href: `/campaigns/${id}/dm/world` });

        for (const s of dmRailSectionsFor(context)) {
            if (s.group === 'libraries') libraries.push(s);
            else if (s.group === 'heroes') available.set(s.key, leafOf(s));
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
            if (s.key === 'my-character') available.set(s.key, leafOf(s));
            else add(leafOf(s));
        }

        for (const s of playerLibrarySectionsFor(context)) {
            libraries.push(s);
        }
    }

    const ordered = (keys: string[]) =>
        keys.flatMap((key) => {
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
        ...(isDM && !context.isTemplate && context.compendium
            ? [{ key: 'compendium', href: `/campaigns/${id}/dm/compendium` }]
            : []),
    ];

    const groups: RailGroup[] = [
        { id: 'game', entries: ordered(isDM ? DM_CORE_ORDER : PLAYER_CORE_ORDER) },
        { id: 'libraries', entries: libraryEntries },
        {
            id: 'extras',
            entries: ordered(isDM ? DM_EXTRA_ORDER : PLAYER_EXTRA_ORDER),
        },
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
