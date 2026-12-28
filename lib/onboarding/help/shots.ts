import type { OnboardingRole } from '@/lib/onboarding/types';

/** A selector is a `data-tour` value (`battle.map`) or any CSS selector */
export type ShotStep =
    // `optional`: skipped when the element is not there (a state a previous run already left behind)
    | { click: string; optional?: boolean }
    | { press: string }
    | { waitFor: string }
    | { hover: string };

export interface ShotDef {
    id: string;
    fixture: 'demo' | 'grim';
    role: OnboardingRole;
    /** `{id}`, `{battleId}` and `{heroId}` come from the fixture */
    path: string;
    steps?: ShotStep[];
    /** `null` = the whole screen */
    target: string | null;
    viewport?: 'desktop' | 'phone';
}

/** `box` is in percent of the image */
export interface ShotMeta {
    width: number;
    height: number;
    box: { x: number; y: number; w: number; h: number } | null;
}

/** Captured, the article block comes with its text: an id leaves this list together with that */
export const AWAITING_ARTICLE: string[] = [
    'battle-dm-tools',
    'sheet-overview',
    'world-toolbar',
];

/** Each has a file, metadata and, unless awaiting one, a `shot` block in an article */
export const SHOTS: ShotDef[] = [
    {
        id: 'battle-dm-tools',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/battles/{battleId}',
        steps: [{ click: 'battle.start', optional: true }],
        target: '[data-slot="dm-tools-drawer"]',
    },
    {
        id: 'world-toolbar',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/dm/world',
        target: '[data-slot="world-tools"]',
    },
    {
        id: 'sheet-overview',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/dm/characters/{heroId}',
        steps: [{ waitFor: '.sheet-root' }],
        target: null,
    },
];
