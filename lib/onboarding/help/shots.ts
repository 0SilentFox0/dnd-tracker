import type { OnboardingRole } from '@/lib/onboarding/types';

/** A selector is a `data-tour` value (`battle.map`) or any CSS selector */
export type ShotStep =
    // `optional`: skipped when the element is not there (a state a previous run already left behind)
    | { click: string; optional?: boolean }
    | { press: string }
    | { waitFor: string }
    | { hover: string }
    | { dblclick: string }
    // to the top of the screen
    | { scroll: string };

export interface ShotDef {
    id: string;
    /** `newcomer`: a campaign where the signed-in user is a player without a hero yet */
    fixture: 'demo' | 'newcomer' | 'grim';
    role: OnboardingRole;
    /** `{id}`, `{battleId}`, `{heroId}` and `{sessionId}` come from the fixture */
    path: string;
    steps?: ShotStep[];
    /** `null` = the whole screen */
    target: string | null;
    /** Save only the region around the target, so that its labels stay readable */
    crop?: boolean;
    /** CSS selectors blanked before the capture: other campaigns, personal values */
    hide?: string[];
    viewport?: 'desktop' | 'phone';
}

/** `box` is in percent of the image */
export interface ShotMeta {
    width: number;
    height: number;
    box: { x: number; y: number; w: number; h: number } | null;
}

/** Captured, the article block comes with its text: an id leaves this list together with that */
export const AWAITING_ARTICLE: string[] = ['battle-dm-tools', 'world-toolbar'];

/** Each has a file, metadata and, unless awaiting one, a `shot` block in an article */
export const SHOTS: ShotDef[] = [
    {
        id: 'campaign-checklist',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}',
        steps: [{ scroll: "section:has(h2:has-text('First steps'))" }],
        target: "section:has(h2:has-text('First steps'))",
        crop: true,
    },
    {
        id: 'campaign-invite',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}',
        target: 'dashboard.summary',
        crop: true,
    },
    {
        id: 'characters-pending',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/dm/characters',
        target: "section:has(h2:has-text('Awaiting approval'))",
        crop: true,
    },
    {
        id: 'join-campaign',
        fixture: 'demo',
        role: 'player',
        path: '/campaigns',
        steps: [{ click: "button:has-text('Join a campaign')" }],
        hide: ['.hud-wide > .grid', '.hud-wide > section'],
        target: '[role=dialog]',
        crop: true,
    },
    {
        id: 'hero-draft-start',
        fixture: 'newcomer',
        role: 'player',
        path: '/campaigns/{id}/character',
        target: 'text=Create character',
        crop: true,
    },
    {
        id: 'hero-draft-form',
        fixture: 'newcomer',
        role: 'player',
        path: '/campaigns/{id}/character/new',
        steps: [{ waitFor: 'text=Create your hero' }],
        target: null,
    },
    {
        id: 'hero-sheet-phone',
        fixture: 'demo',
        role: 'player',
        path: '/campaigns/{id}/character',
        steps: [{ waitFor: '.sheet-root' }],
        target: null,
        viewport: 'phone',
    },
    {
        id: 'show-button',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/dm/show',
        steps: [
            { click: 'show.start', optional: true },
            { waitFor: 'button:has-text("Next")' },
            { click: "a[aria-label='Dashboard']" },
            { waitFor: 'dashboard.header' },
        ],
        target: 'show.header',
        crop: true,
    },
    {
        id: 'session-button',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}',
        target: "button:has-text('End session')",
        crop: true,
    },
    {
        id: 'session-summary',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/dm/sessions/{sessionId}',
        target: "button:has-text('Retell with AI')",
        crop: true,
    },
    {
        id: 'call-join',
        fixture: 'demo',
        role: 'player',
        path: '/campaigns/{id}',
        target: "button:has-text('Voice call')",
        crop: true,
    },
    {
        id: 'call-battle-button',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/battles/{battleId}',
        steps: [{ click: 'battle.start', optional: true }],
        target: "button[aria-label='Voice call']",
        crop: true,
    },
    {
        id: 'journal-filters',
        fixture: 'demo',
        role: 'player',
        path: '/campaigns/{id}/journal',
        target: "button:has-text('Completed (')",
        crop: true,
    },
    {
        id: 'journal-track',
        fixture: 'demo',
        role: 'player',
        path: '/campaigns/{id}/journal',
        target: "button:has-text('Track quest')",
        crop: true,
    },
    {
        id: 'acquaintance-create',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/dm/scenario',
        steps: [
            { click: 'text=The Bell Beneath Briarwood >> nth=-1' },
            { click: "button[aria-label='Edit']" },
            { waitFor: 'text=Tag matches' },
            { dblclick: 'text=mill wheel turns' },
            { click: "button[aria-label='Acquaintance']" },
        ],
        target: '[role=dialog]',
        crop: true,
    },
    {
        id: 'acquaintances-hidden',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/acquaintances',
        target: 'text=Hidden >> nth=0',
        crop: true,
    },
    {
        id: 'acquaintances-setting',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}',
        steps: [
            { click: "button:has-text('Edit settings')" },
            { scroll: 'text=Acquaintances available to players' },
        ],
        target: "div:has(> button[role=switch]):has-text('Acquaintances available')",
        crop: true,
    },
    {
        id: 'acquaintances-player',
        fixture: 'demo',
        role: 'player',
        path: '/campaigns/{id}/acquaintances',
        steps: [{ waitFor: 'textarea' }],
        target: null,
    },
    {
        id: 'sheet-overview',
        fixture: 'demo',
        role: 'player',
        path: '/campaigns/{id}/character',
        steps: [{ waitFor: '.sheet-root' }],
        target: null,
    },
    {
        id: 'sheet-tabs',
        fixture: 'demo',
        role: 'player',
        path: '/campaigns/{id}/character',
        steps: [{ scroll: '[data-slot=hud-tabs]' }],
        target: '[data-slot=hud-tabs] [role=tablist]',
        crop: true,
    },
    {
        id: 'sheet-story',
        fixture: 'demo',
        role: 'player',
        path: '/campaigns/{id}/character?tab=story',
        steps: [{ scroll: '[data-slot=hud-tabs]' }],
        target: null,
    },
    {
        id: 'ai-api-tokens',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/dm/ai',
        target: "button:has-text('Create token')",
        crop: true,
    },
    {
        id: 'dice-preview',
        fixture: 'demo',
        role: 'dm',
        path: '/settings/dice',
        steps: [{ waitFor: "button:has-text('Roll again')" }],
        target: null,
    },
    {
        id: 'dice-colors',
        fixture: 'demo',
        role: 'dm',
        path: '/settings/dice',
        target: "section:has(h2:has-text('Colors'))",
        crop: true,
    },
    {
        id: 'dice-save',
        fixture: 'demo',
        role: 'dm',
        path: '/settings/dice',
        steps: [{ scroll: "h2:has-text('Material')" }],
        target: "button:has-text('Save')",
        crop: true,
    },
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
];
