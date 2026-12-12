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

const CHARACTER_KEYS = ['races', 'classes', 'backgrounds', 'feats', 'careers'];

const ITEMS_MAGIC_KEYS = [
    'skills',
    'skill-trees',
    'spells',
    'spell-groups',
    'artifacts',
];

const LOOSE_LIBRARY_KEYS = ['units', 'maps', 'rules'];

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

    const libraries = new Map<string, RailLeaf>();

    let heroes: RailLeaf | undefined;

    if (isDM) {
        add({ key: 'world', href: `/campaigns/${id}/dm/world` });

        for (const s of dmDashboardSectionsFor(context)) {
            if (s.group === 'libraries') libraries.set(s.key, leafOf(s));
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
            libraries.set(s.key, leafOf(s));
        }
    }

    const game = (isDM ? DM_GAME_ORDER : PLAYER_GAME_ORDER).flatMap((key) => {
        const leaf = available.get(key);

        return leaf ? [leaf] : [];
    });

    const pick = (keys: string[]) =>
        keys.flatMap((key) => {
            const leaf = libraries.get(key);

            return leaf ? [leaf] : [];
        });

    const flyout = (
        key: RailFlyout['key'],
        items: RailLeaf[]
    ): RailEntry[] => {
        if (items.length === 0) return [];

        if (items.length === 1) return items;

        return [{ key, items }];
    };

    const libraryEntries: RailEntry[] = [
        ...flyout('character', pick(CHARACTER_KEYS)),
        ...flyout('itemsMagic', pick(ITEMS_MAGIC_KEYS)),
        ...pick(LOOSE_LIBRARY_KEYS),
    ];

    const groups: RailGroup[] = [
        { id: 'game', entries: game },
        { id: 'heroes', entries: heroes ? [heroes] : [] },
        { id: 'libraries', entries: libraryEntries },
    ];

    return groups.filter((g) => g.entries.length > 0);
}

const trimSlash = (p: string) => (p.length > 1 ? p.replace(/\/+$/, '') : p);

export function activeRailKey(
    pathname: string,
    groups: RailGroup[]
): string | null {
    const path = trimSlash(pathname);

    let best: RailLeaf | null = null;

    for (const group of groups) {
        for (const entry of group.entries) {
            for (const leaf of isFlyout(entry) ? entry.items : [entry]) {
                const matches =
                    leaf.key === 'overview'
                        ? path === leaf.href
                        : path === leaf.href || path.startsWith(`${leaf.href}/`);

                if (matches && (!best || leaf.href.length > best.href.length)) {
                    best = leaf;
                }
            }
        }
    }

    return best?.key ?? null;
}
