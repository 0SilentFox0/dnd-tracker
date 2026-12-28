import type { OnboardingRole } from '@/lib/onboarding/types';

/** A selector is a `data-tour` value (`battle.map`) or any CSS selector */
export type ShotStep =
    // `optional`: skipped when the element is not there (a state a previous run already left behind)
    // `force`: for map tokens, which let the pointer through to their cell
    | { click: string; optional?: boolean; force?: boolean }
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
    /** `{id}`, `{battleId}`, `{mazeId}`, `{heroId}` and `{sessionId}` come from the fixture */
    path: string;
    steps?: ShotStep[];
    /** `null` = the whole screen */
    target: string | null;
    /** Save only the region around the target; `tight` keeps no surroundings */
    crop?: boolean | 'tight';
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
export const AWAITING_ARTICLE: string[] = ['world-toolbar'];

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
        target: "div:has(> button[aria-label='Copy code'])",
        crop: 'tight',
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
        steps: [
            { click: 'battle.start', optional: true },
            { click: 'battle.dm-actions' },
        ],
        target: '[data-slot="dm-tools-drawer"]',
        crop: true,
    },
    {
        id: 'battle-join',
        fixture: 'demo',
        role: 'player',
        path: '/campaigns/{id}',
        target: "a[aria-label='Join the battle']",
        crop: true,
        viewport: 'phone',
    },
    {
        id: 'battle-initiative',
        fixture: 'demo',
        role: 'player',
        path: '/campaigns/{id}/battles/{battleId}',
        steps: [{ click: "button[aria-label='Initiative order']" }],
        target: '[data-slot=sheet]',
        crop: true,
        viewport: 'phone',
    },
    {
        id: 'battle-actions',
        fixture: 'demo',
        role: 'player',
        path: '/campaigns/{id}/battles/{battleId}',
        steps: [{ click: 'battle.turn-controls' }],
        target: '[data-slot=sheet]',
        crop: true,
        viewport: 'phone',
    },
    {
        id: 'battle-map-controls',
        fixture: 'demo',
        role: 'player',
        path: '/campaigns/{id}/battles/{battleId}',
        steps: [
            { waitFor: 'battle.map' },
            { click: "button[aria-label='Show minimap']", optional: true },
        ],
        target: "button[aria-label='Collapse minimap']",
        crop: true,
        viewport: 'phone',
    },
    {
        id: 'battle-enemy-card',
        fixture: 'demo',
        role: 'player',
        path: '/campaigns/{id}/battles/{battleId}',
        steps: [
            { waitFor: 'battle.map' },
            { click: "button[aria-label='Return to token']" },
            { click: "button[aria-label='Giant Wolf Spider #2']", force: true },
        ],
        target: '[data-slot=sheet]',
        crop: true,
        viewport: 'phone',
    },
    {
        id: 'battle-hero-card',
        fixture: 'demo',
        role: 'player',
        path: '/campaigns/{id}/battles/{battleId}',
        steps: [
            { waitFor: 'battle.map' },
            { click: "button[aria-label='Return to token']" },
            { click: "button[aria-label='Lark, trail scout']", force: true },
        ],
        target: '[data-slot=sheet]',
        crop: true,
        viewport: 'phone',
    },
    {
        id: 'battle-list',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/dm/battles',
        target: 'battle.card',
        crop: true,
    },
    {
        id: 'battle-doors',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/dm/battles/new',
        steps: [
            { click: "button[role=tab]:has-text('Map')" },
            { click: 'text=Own map' },
            { click: 'text=Empty grid' },
            { click: "button:has-text('Walls and doors')" },
        ],
        target: "div:has(> button:has-text('Erase wall'))",
        crop: true,
    },
    {
        id: 'battle-fog-modes',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/battles/{battleId}',
        steps: [
            { click: 'battle.dm-actions' },
            { click: "button[role=radio]:has-text('Advanced')" },
            { click: "button[aria-label='Environment']" },
            { click: "button[aria-label^='Fog']" },
            { hover: 'battle.topbar' },
        ],
        target: "div:has(> button:has-text('Hero vision'))",
        crop: true,
        hide: ['[role=tooltip]'],
    },
    {
        id: 'battle-log',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/battles/{battleId}',
        steps: [{ click: 'battle.log' }],
        target: '[data-slot=side-sheet]',
        crop: true,
    },
    {
        id: 'battle-crit-setting',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}',
        steps: [
            { click: "button:has-text('Edit settings')" },
            { scroll: '#crit-choice-by-dm' },
        ],
        target: 'div:has(> #crit-choice-by-dm)',
        crop: true,
    },
    {
        id: 'battle-music',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/battles/{battleId}',
        steps: [{ click: 'battle.dm-music' }, { waitFor: 'music.playlist' }],
        target: '[data-slot="dm-tools-drawer"]',
        crop: true,
    },
    {
        id: 'battle-soundboard',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/battles/{battleId}',
        steps: [{ click: 'battle.dm-soundboard' }],
        target: '[data-slot="dm-tools-drawer"]',
        crop: true,
    },
    {
        id: 'battle-maps-page',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/dm/maps',
        target: "button:has-text('New map')",
        crop: true,
    },
    {
        id: 'battle-generate',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/dm/battles/new',
        steps: [
            { click: "button[role=tab]:has-text('Map')" },
            { click: 'text=Own map' },
            { click: "button:has-text('Generate terrain')" },
        ],
        target: "div:has(> h3:has-text('Terrain generator'))",
        crop: true,
    },
    {
        id: 'battle-plan-pending',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/battles/{mazeId}',
        steps: [{ waitFor: 'battle.map' }],
        target: "div:has(> div > button:has-text('Later'))",
        crop: true,
    },
    {
        id: 'battle-plan-editor',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/battles/{mazeId}',
        steps: [
            { click: "button:has-text('Later')", optional: true },
            { click: 'battle.dm-actions' },
            { click: "button:has-text('Battle plan')" },
        ],
        target: '[role=dialog]',
        crop: true,
    },
    {
        id: 'unit-lore',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/dm/units',
        steps: [
            { click: "a[aria-label='Priest Acolyte']" },
            { scroll: "h3:has-text('Lore')" },
        ],
        target: "button:has-text('Edit') >> nth=0",
        crop: true,
    },
    {
        id: 'battle-balance',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/dm/battles/new',
        steps: [
            {
                click: "button[aria-label^='Add Sable Quill'][aria-label$='allies']",
            },
            { click: "button[aria-label^='Add Brask'][aria-label$='allies']" },
            { click: "button[role=radio]:has-text('Creatures')" },
            {
                click: "button[aria-label^='Add Treant'][aria-label$='enemies']",
            },
            {
                click: "button[aria-label^='Add Guard Captain'][aria-label$='enemies']",
            },
        ],
        target: "div:has(> button[aria-label='Balance details'])",
        crop: true,
    },
    {
        id: 'battle-reserve',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/dm/battles/new',
        steps: [
            {
                click: "button[aria-label^='Add Sable Quill'][aria-label$='allies']",
            },
            { click: "button[aria-label^='Add Brask'][aria-label$='allies']" },
            { click: "button[role=radio]:has-text('Creatures')" },
            {
                click: "button[aria-label^='Add Treant'][aria-label$='enemies']",
            },
            {
                click: "button[aria-label^='Add Guard Captain'][aria-label$='enemies']",
            },
        ],
        target: "button[title^='Reserve'] >> nth=-1",
        crop: true,
    },
    {
        id: 'battle-layout-menu',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/battles/{battleId}',
        steps: [{ click: 'battle.settings' }],
        target: '[role=menu], [data-slot=sheet], [role=dialog]',
        crop: true,
    },
    {
        id: 'battle-layout-editor',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/dm/interface',
        steps: [{ waitFor: 'h2:has-text("Action order")' }],
        target: null,
    },
    {
        id: 'battle-layout-actions',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/dm/interface',
        steps: [{ scroll: "h2:has-text('Action order')" }],
        target: "section:has(> h2:has-text('Action order'))",
        crop: true,
    },
    {
        id: 'world-toolbar',
        fixture: 'demo',
        role: 'dm',
        path: '/campaigns/{id}/dm/world',
        target: '[data-slot="world-tools"]',
    },
];
