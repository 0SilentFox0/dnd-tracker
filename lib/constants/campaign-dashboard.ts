import type { IconType } from 'react-icons';
import { GiAnvilImpact, GiTreeBranch } from 'react-icons/gi';
import type { LucideIcon } from 'lucide-react';
import {
    Award,
    BookOpen,
    Briefcase,
    Contact,
    Cpu,
    Gem,
    GitBranch,
    GraduationCap,
    Images,
    Map as MapIcon,
    Music,
    Network,
    Scale,
    ScrollText,
    Shield,
    Skull,
    Sparkles,
    Swords,
    User,
    Users,
    Wand2,
} from 'lucide-react';

import {
    type DmSectionContext,
    dmSectionsFor,
    dmTilesFor,
} from '@/lib/constants/campaigns';

export type DashboardGroupKey = 'game' | 'heroes' | 'libraries' | 'player';

export interface DashboardSection {
    key: string;
    href: (campaignId: string) => string;
    icon: LucideIcon;
    group: DashboardGroupKey;
    flyout?: 'character' | 'itemsMagic';
    railIcon?: IconType;
}

const dm = (path: string) => (id: string) => `/campaigns/${id}/dm/${path}`;

const acquaintances = (id: string) => `/campaigns/${id}/acquaintances`;

export const DM_DASHBOARD_SECTIONS: DashboardSection[] = [
    { key: 'scenario', href: dm('scenario'), icon: ScrollText, group: 'game' },
    { key: 'graph', href: dm('graph'), icon: Network, group: 'game' },
    { key: 'battles', href: dm('battles'), icon: Swords, group: 'game' },
    { key: 'show', href: dm('show'), icon: Images, group: 'game' },
    { key: 'maps', href: dm('maps'), icon: MapIcon, group: 'libraries' },
    { key: 'music', href: dm('music'), icon: Music, group: 'game' },
    { key: 'acquaintances', href: acquaintances, icon: Contact, group: 'game' },
    { key: 'ai', href: dm('ai'), icon: Cpu, group: 'game' },
    { key: 'characters', href: dm('characters'), icon: Users, group: 'heroes' },
    { key: 'units', href: dm('units'), icon: Skull, group: 'libraries' },
    {
        key: 'spells',
        href: dm('spells'),
        icon: Sparkles,
        group: 'libraries',
        flyout: 'itemsMagic',
    },
    {
        key: 'artifacts',
        href: dm('artifacts'),
        icon: Gem,
        group: 'libraries',
        flyout: 'itemsMagic',
    },
    {
        key: 'skills',
        href: dm('skills'),
        icon: BookOpen,
        group: 'libraries',
        flyout: 'itemsMagic',
    },
    {
        key: 'skill-trees',
        href: dm('system/skill-trees'),
        icon: GitBranch,
        group: 'libraries',
        flyout: 'itemsMagic', railIcon: GiTreeBranch,
    },
    {
        key: 'races',
        href: dm('races'),
        icon: Shield,
        group: 'libraries',
        flyout: 'character',
    },
    {
        key: 'classes',
        href: dm('classes'),
        icon: GraduationCap,
        group: 'libraries',
        flyout: 'character',
    },
    {
        key: 'backgrounds',
        href: dm('backgrounds'),
        icon: Award,
        group: 'libraries',
        flyout: 'character',
    },
    {
        key: 'careers',
        href: dm('system/careers'),
        icon: Briefcase,
        group: 'libraries',
        flyout: 'character', railIcon: GiAnvilImpact,
    },
    {
        key: 'feats',
        href: dm('feats'),
        icon: Award,
        group: 'libraries',
        flyout: 'character',
    },
    {
        key: 'spell-groups',
        href: dm('spell-groups'),
        icon: Wand2,
        group: 'libraries',
        flyout: 'itemsMagic',
    },
    { key: 'rules', href: dm('rules'), icon: Scale, group: 'libraries' },
];

export function dashboardHiddenKeys({
    isDM,
    hasWorld,
    acquaintancesEnabled,
    demoCopy = false,
}: {
    isDM: boolean;
    hasWorld: boolean;
    acquaintancesEnabled: boolean;
    demoCopy?: boolean;
}): string[] {
    return [
        ...(demoCopy ? ['ai'] : []),
        ...(hasWorld ? [] : ['player-world']),
        ...(isDM || acquaintancesEnabled ? [] : ['acquaintances']),
    ];
}

const CAMPAIGN_LEVEL_KEYS = new Set(['acquaintances']);

export type DashboardContext = DmSectionContext;

export const DEFAULT_DASHBOARD_CONTEXT: DashboardContext = {
    isTemplate: false,
    classesEnabled: false,
};

/** Visibility comes from DM_SECTIONS (templates, classes rules). */
export function dmDashboardSectionsFor(
    ctx: DashboardContext
): DashboardSection[] {
    const visible = new Set(dmTilesFor(ctx).map((s) => s.path));

    return DM_DASHBOARD_SECTIONS.filter((s) =>
        CAMPAIGN_LEVEL_KEYS.has(s.key) ? !ctx.isTemplate : visible.has(s.key)
    );
}

/** Navigation lists every section the DM may open, including ones without a dashboard tile. */
export function dmRailSectionsFor(ctx: DashboardContext): DashboardSection[] {
    const visible = new Set(dmSectionsFor(ctx).map((s) => s.path));

    return DM_DASHBOARD_SECTIONS.filter((s) =>
        CAMPAIGN_LEVEL_KEYS.has(s.key) ? !ctx.isTemplate : visible.has(s.key)
    );
}

export const PLAYER_DASHBOARD_SECTIONS: DashboardSection[] = [
    {
        key: 'my-character',
        href: (id) => `/campaigns/${id}/character`,
        icon: User,
        group: 'player',
    },
    {
        key: 'player-show',
        href: (id) => `/campaigns/${id}/show`,
        icon: Images,
        group: 'player',
    },
    {
        key: 'player-world',
        href: (id) => `/campaigns/${id}/world`,
        icon: MapIcon,
        group: 'player',
    },
    {
        key: 'acquaintances',
        href: acquaintances,
        icon: Contact,
        group: 'player',
    },
];

/** Libraries players can browse read-only (same pages as the DM's, edit controls hidden). */
export const PLAYER_LIBRARY_KEYS: readonly string[] = [
    'spells',
    'skills',
    'units',
    'races',
    'feats',
    'classes',
];

export function playerLibrarySectionsFor(
    ctx: DashboardContext
): DashboardSection[] {
    const visible = new Set(dmTilesFor(ctx).map((s) => s.path));

    return DM_DASHBOARD_SECTIONS.filter(
        (s) => PLAYER_LIBRARY_KEYS.includes(s.key) && visible.has(s.key)
    );
}

export const DM_QUICK_SECTION_KEYS: readonly string[] = [
    'show',
    'music',
    'graph',
    'acquaintances',
    'ai',
];
