import type { BattleStatus } from '@/lib/constants/battle';
import type { CampaignRoleValue } from '@/lib/constants/campaign/campaigns';
import type {
    SYNC_SCOPES,
    SYNC_STATUSES,
} from '@/lib/constants/content/source-sync';
import type { Ruleset } from '@/lib/utils/rules';
import type { MagicAbilityUse } from '@/lib/utils/rules/magic-layers/conflicts';
import type { Composition } from '@/lib/utils/rules/systems/catalog';
import type { TemplateContentLocale } from '@/lib/utils/templates/manifest';
import type { BattleParticipant } from '@/types/battle';
import type { SessionHeadline } from '@/types/campaign/sessions';
import type { RevealShape } from '@/types/campaign/world';
import type { CampaignOnboardingResponse } from '@/types/platform/onboarding';
import type { LogLine } from '@/types/text';

export interface Campaign {
    id: string;
    /** Set on a personal demo copy */
    demoOwnerId?: string | null;
    name: string;
    description?: string;
    coverImage?: string | null;
    inviteCode?: string;
    dmUserId: string;
    maxLevel: number;
    allowPlayerEdit: boolean;
    critChoiceByDm: boolean;
    acquaintancesEnabled: boolean;
    mapLibraryEnabled: boolean;
    status: string;
    kind?: 'campaign' | 'template';
    members?: CampaignMembership[];
}

export type CampaignWithWarnings = Campaign & { warnings?: string[] };

export type CampaignBundle = Record<string, unknown>;

export interface TemplateCard {
    id: string;
    name: string;
    description: string | null;
    visibility: string;
    counts: Record<string, number>;
    credits?: string | null;
    locale?: string | null;
    templateKey?: string | null;
    kind?: string;
    availableLocales?: readonly string[];
    system?: string;
}

export interface TemplateList {
    official: TemplateCard[];
    mine: TemplateCard[];
}

export interface BundleFile {
    name: string;
    bundle: CampaignBundle;
    entities: number;
}

export type TemplateSelection = {
    templateId?: string | null;
    file?: BundleFile;
    contentLocale?: TemplateContentLocale;
};

export interface CampaignMembership {
    id: string;
    userId: string;
    role: string;
    user?: PublicUser;
}

export interface PublicUser {
    id: string;
    displayName: string;
    avatar: string | null;
}

export interface CampaignMember {
    id: string;
    displayName: string;
    role: CampaignRoleValue;
    email?: string;
}

export interface CampaignSettings {
    name: string;
    description: string | null;
    coverImage: string | null;
    maxLevel: number;
    allowPlayerEdit: boolean;
    critChoiceByDm: boolean;
    acquaintancesEnabled: boolean;
    mapLibraryEnabled: boolean;
    status: string;
}

export interface CampaignSettingsMeta {
    createdFromId: string | null;
    isTemplate: boolean;
    canDelete: boolean;
    credits?: string | null;
}

export interface ActiveBattleRef {
    id: string;
    campaignId: string;
}

export interface ActiveShowRef {
    campaignId: string;
}

export interface ActiveSessions {
    battles: ActiveBattleRef[];
    shows: ActiveShowRef[];
}

export type SourceSyncScope = (typeof SYNC_SCOPES)[number];

export type SourceSyncStatus = (typeof SYNC_STATUSES)[number];

export type SyncRef = {
    scope: SourceSyncScope;
    key: string;
    sourceHash: string | null;
    status: SourceSyncStatus;
};

export type SourceApplyBody = { apply: SyncRef[]; ignore: SyncRef[] };

export type SourceDiffItem = {
    scope: SourceSyncScope;
    key: string;
    localId: string | null;
    name: string;
    status: SourceSyncStatus;
    changedFields: string[];
    sourceHash: string | null;
    requires: Array<{ scope: SourceSyncScope; key: string; name: string }>;
    usage?: { characters: number; content: number };
};

export type SourceDiff = {
    source: { id: string; name: string; kind: string };
    syncedAt: string | null;
    items: SourceDiffItem[];
};

export type TemplatePublishResult = {
    version: number;
    added: number;
    changed: number;
    removed: number;
};

export type SourceApplyResult = {
    applied: number;
    ignored: number;
    autoAdded: Array<{ scope: SourceSyncScope; key: string; name: string }>;
    warnings: string[];
};

export interface DmDashboardData {
    pendingDrafts: number;
    scenarioPages: { id: string; title: string }[];
    battles: { id: string; name: string; status: BattleStatus }[];
    sourceUpdate: { sourceVersion: number } | null;
    latestSession: {
        id: string;
        title: string;
        subtitle: string | null;
        playedAt: string | null;
        lastChapter: { id: string; title: string } | null;
        nextChapter: { id: string; title: string } | null;
    } | null;
    lastGameSession: {
        id: string;
        name: string;
        startedAt: string;
        endedAt: string;
        headline: SessionHeadline | null;
    } | null;
    party: (HeroFigures & {
        id: string;
        name: string;
        race: string;
        class: string;
        avatar: string | null;
    })[];
    worldMap: WorldMapPreview | null;
}

/** Null = the system of the campaign has no such value; `figures` are what it shows instead */
export interface HeroFigures {
    level: number | null;
    armorClass: number | null;
    speed: number | null;
    figures: { label: LogLine; value: number }[];
}

export interface DashboardHero extends HeroFigures {
    id: string;
    name: string;
    race: string;
    class: string;
    avatar: string | null;
    status: string;
    reviewNote: string | null;
    seenLevel: number | null;
}

export interface HeroHpValue {
    current: number;
    max: number;
    temp: number;
}

export interface WorldMapPreview {
    id: string;
    name: string;
    imageUrl: string;
    /** Player view of a fogged map: what the player's heroes have revealed */
    fog?: {
        width: number;
        height: number;
        radius: number;
        shapes: RevealShape[];
    };
}

export interface PlayerDashboardData {
    hero: DashboardHero | null;
    activeBattle: { battleId: string; hp: HeroHpValue } | null;
    worldMap: WorldMapPreview | null;
}

export interface ConditionUsage {
    battles: {
        id: string;
        name: string;
        status: string;
        participants: string[];
    }[];
    spells: { id: string; name: string }[];
    units: { id: string; name: string }[];
    skills: { id: string; name: string }[];
    artifacts: { id: string; name: string }[];
    artifactSets: { id: string; name: string }[];
    classes: { id: string; name: string }[];
    backgrounds: { id: string; name: string }[];
    races: { id: string; name: string }[];
    feats: { id: string; name: string }[];
    statusEffects: { id: string; name: string }[];
}

export type CampaignRulesView = Ruleset & {
    systemLocked?: boolean;
    hasCharacters?: boolean;
    composition?: Composition;
};

export interface GameClockEvent {
    campaignId: string;
    gameMinutes: number;
}

export interface DmRequest {
    id: string;
    characterId: string;
    characterName: string;
    spellName: string;
    question: string | null;
    answer: string | null;
    answeredAt: string | null;
    createdAt: string;
}

/** What the campaign page hands the dashboard grid */
export interface DashboardPageData {
    campaign: {
        members: Array<CampaignMembership & { user: PublicUser }>;
        dmUserId: string;
        inviteCode: string | null;
        acquaintancesEnabled: boolean;
    };
    user: { id: string };
    isDM: boolean;
    isTemplate: boolean;
    hasMembership: boolean;
    showDmBlocks: boolean;
    dm: DmDashboardData | null;
    player: PlayerDashboardData | null;
    onboarding: CampaignOnboardingResponse | null;
}

/** What the campaign's content does with actions, for the warnings of the actions screen */
export interface ActionFacts {
    /** A creature or a hero makes several strikes with one attack */
    multiattack: boolean;
    /** Some spell or ability is written down as a bonus action */
    bonusContent: boolean;
    /** Some ability hands out an action more */
    extraActions: boolean;
}

/** Facts of a campaign the screen of spell payment warns and shows an example with */
export interface MagicFacts {
    abilities: MagicAbilityUse[];
    lowestMaxHp?: number;
    hero?: BattleParticipant;
}
