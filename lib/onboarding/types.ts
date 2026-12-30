import type { HelpIconKey } from '@/lib/constants/platform/help-icons';
export type OnboardingRole = 'dm' | 'player';

export type OnboardingAudience = OnboardingRole | 'all';

export interface DmFacts {
    races: number;
    units: number;
    players: number;
    activePlayerCharacters: number;
    pendingDrafts: number;
    battles: number;
    battlesStarted: number;
    scenarioPages: number;
    decks: number;
    tracks: number;
    aiKeys: number;
}

export interface PlayerFacts {
    ownCharacter: 'none' | 'pending' | 'active';
    sheetSeen: boolean;
    joinedBattle: boolean;
}

export type OnboardingFacts =
    | { role: 'dm'; dm: DmFacts }
    | { role: 'player'; player: PlayerFacts };

export interface StepVariant {
    name: string;
    params?: Record<string, number>;
}

export interface OnboardingStep<F> {
    id: string;
    href?: (campaignId: string) => string;
    helpSlug?: string;
    optional?: boolean;
    informational?: boolean;
    variant?: (facts: F) => StepVariant | undefined;
    isDone: (facts: F) => boolean;
}

export interface OnboardingHintDef {
    id: string;
    audience: OnboardingAudience;
    helpSlug?: string;
    /** Catalog path of `title`/`body` for a hint whose texts load with its screen; the screen passes them in */
    textsAt?: string;
}

export interface WhatsNewEntry {
    id: string;
    date: string;
    audience: OnboardingAudience;
    href?: string;
}

export type HelpBlockDef =
    | { kind: 'p' }
    | { kind: 'list'; count: number }
    | { kind: 'link'; href: string }
    | { kind: 'shot'; id: string }
    | { kind: 'keys'; keys: string[] };

export const HELP_AREAS = [
    'start',
    'campaign',
    'hero',
    'battle',
    'maps',
    'world',
    'libraries',
    'scenario',
    'media',
    'rules',
    'ai',
    'account',
] as const;

export type HelpArea = (typeof HELP_AREAS)[number];

export interface HelpArticleDef {
    slug: string;
    area: HelpArea;
    audience: OnboardingAudience;
    /** Route patterns the article describes, `[x]` for dynamic segments */
    pages?: string[];
    open?: { rail: string | Record<OnboardingRole, string> } | { href: string };
    related?: string[];
    icon: HelpIconKey;
    sections: { icon: HelpIconKey; blocks: HelpBlockDef[] }[];
}

export type ChecklistState = 'open' | 'collapsed' | 'hidden';

export type OnboardingFlags = Record<string, string | null>;
