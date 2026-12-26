import {
    Award,
    BookOpen,
    Bot,
    Briefcase,
    Cpu,
    Gem,
    GitBranch,
    GraduationCap,
    Images,
    type LucideIcon,
    Map as MapIcon,
    Music,
    Network,
    Scale,
    ScrollText,
    Shield,
    Skull,
    Sparkles,
    Swords,
    Users,
    Wand2,
} from 'lucide-react';

import {
    dmSectionsOf,
    type SystemSelection,
} from '@/lib/utils/rules/systems/catalog';
import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';

export const CampaignRole = { DM: 'dm', PLAYER: 'player' } as const;

export type CampaignRoleValue =
    (typeof CampaignRole)[keyof typeof CampaignRole];

export const CampaignStatus = {
    ACTIVE: 'active',
    ARCHIVED: 'archived',
} as const;

export type CampaignStatus =
    (typeof CampaignStatus)[keyof typeof CampaignStatus];

export const CampaignKind = {
    CAMPAIGN: 'campaign',
    TEMPLATE: 'template',
} as const;

export const DEMO_PROVISIONING_STATUS = 'provisioning';

export const isDemoCopy = (c: { demoOwnerId?: string | null }) =>
    !!c.demoOwnerId;

export type CampaignKind = (typeof CampaignKind)[keyof typeof CampaignKind];

export const CampaignVisibility = {
    PRIVATE: 'private',
    OFFICIAL: 'official',
} as const;

export type CampaignVisibility =
    (typeof CampaignVisibility)[keyof typeof CampaignVisibility];

export const DEFAULT_TEMPLATE_LOCALE = 'en';

export interface DmSection {
    path: string;
    icon: LucideIcon;
    templateVisible: boolean;
    requiresClasses?: boolean;
    /** the page lives at dm/system/<path> and is rendered by the owning module */
    systemPage?: true;
    /** skill libraries have no use in 5e class campaigns */
    hiddenWithClasses?: boolean;
    /** campaign page tile: in every kind, only on templates, or none (menu only) */
    tile: 'all' | 'template' | 'none';
    /** shown only for campaigns with the map library flag on */
    requiresMapLibrary?: true;
}

export const DM_SECTIONS: readonly DmSection[] = [
    { path: 'scenario', icon: ScrollText, templateVisible: false, tile: 'all' },
    { path: 'graph', icon: Network, templateVisible: false, tile: 'all' },
    { path: 'characters', icon: Users, templateVisible: false, tile: 'all' },
    { path: 'units', icon: Skull, templateVisible: true, tile: 'all' },
    { path: 'spells', icon: Sparkles, templateVisible: true, tile: 'all' },
    { path: 'artifacts', icon: Gem, templateVisible: true, tile: 'all' },
    {
        path: 'skills',
        icon: BookOpen,
        systemPage: true,
        templateVisible: true,
        hiddenWithClasses: true,
        tile: 'all',
    },
    {
        path: 'skill-trees',
        icon: GitBranch,
        systemPage: true,
        templateVisible: true,
        hiddenWithClasses: true,
        tile: 'all',
    },
    { path: 'races', icon: Shield, templateVisible: true, tile: 'all' },
    {
        path: 'classes',
        icon: GraduationCap,
        templateVisible: true,
        requiresClasses: true,
        tile: 'all',
    },
    {
        path: 'backgrounds',
        icon: Award,
        templateVisible: true,
        requiresClasses: true,
        tile: 'all',
    },
    {
        path: 'feats',
        icon: Award,
        templateVisible: true,
        requiresClasses: true,
        tile: 'all',
    },
    {
        path: 'careers',
        icon: Briefcase,
        templateVisible: false,
        systemPage: true,
        tile: 'all',
    },
    { path: 'battles', icon: Swords, templateVisible: false, tile: 'all' },
    { path: 'music', icon: Music, templateVisible: true, tile: 'all' },
    { path: 'show', icon: Images, templateVisible: false, tile: 'all' },
    {
        path: 'maps',
        icon: MapIcon,
        templateVisible: false,
        requiresMapLibrary: true,
        tile: 'all',
    },
    {
        path: 'spell-groups',
        icon: Wand2,
        templateVisible: true,
        tile: 'template',
    },
    { path: 'rules', icon: Scale, templateVisible: true, tile: 'all' },
    {
        path: 'artifact-sets',
        icon: Gem,
        templateVisible: false,
        systemPage: true,
        tile: 'none',
    },
    { path: 'assistant', icon: Bot, templateVisible: false, tile: 'none' },
    { path: 'ai', icon: Cpu, templateVisible: true, tile: 'all' },
];

export interface DmSectionContext {
    isTemplate: boolean;
    classesEnabled: boolean;
    mapLibraryEnabled?: boolean;
    /** the rule system reads JSON compendiums */
    compendium?: boolean;
    system?: SystemSelection;
}

const OWNED_SECTIONS: ReadonlySet<string> = new Set(
    (SYSTEM_META as readonly SystemMeta[]).flatMap((m) => m.dmSections ?? [])
);

const SYSTEM_PAGES: ReadonlySet<string> = new Set(
    DM_SECTIONS.filter((s) => s.systemPage).map((s) => s.path)
);

/** Path under `dm/` of a section or of the library of a content kind */
export const dmPathOf = (path: string) =>
    SYSTEM_PAGES.has(path) ? `system/${path}` : path;

export const dmSectionHref = (campaignId: string, s: DmSection) =>
    `/campaigns/${campaignId}/dm/${dmPathOf(s.path)}`;

export const dmSectionsFor = ({
    isTemplate,
    classesEnabled,
    mapLibraryEnabled = false,
    system,
}: DmSectionContext): DmSection[] => {
    const active = system ? dmSectionsOf(system) : new Set<string>();

    return DM_SECTIONS.filter(
        (s) =>
            (!isTemplate || s.templateVisible) &&
            (!OWNED_SECTIONS.has(s.path) || active.has(s.path)) &&
            (!s.requiresClasses || classesEnabled) &&
            (!s.requiresMapLibrary || mapLibraryEnabled) &&
            !(s.hiddenWithClasses && classesEnabled)
    );
};

export const dmTilesFor = (ctx: DmSectionContext): DmSection[] =>
    dmSectionsFor(ctx).filter(
        (s) => s.tile === 'all' || (s.tile === 'template' && ctx.isTemplate)
    );
