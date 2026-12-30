import type { WhatsNewEntry } from '@/lib/onboarding/types';
import { WHATS_NEW_HISTORY } from '@/lib/onboarding/whats-new-history';
import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';

/** Newest entries shown in the UI and bundled into the root chunk; older ones stay in the catalog as history. */
export const WHATS_NEW_BUNDLED = 15;

const CORE_WHATS_NEW: WhatsNewEntry[] = [
    {
        id: '2026-12-30-hero-story',
        date: '2026-12-30',
        audience: 'all',
    },
    {
        id: '2026-12-30-spell-price-library',
        date: '2026-12-30',
        audience: 'dm',
        href: '/help/dm-magic-payment',
    },
    {
        id: '2026-12-30-rules-simulator',
        date: '2026-12-30',
        audience: 'dm',
        href: '/help/dm-rules-simulator',
    },
    {
        id: '2026-12-30-rule-book-spreads',
        date: '2026-12-30',
        audience: 'all',
        href: '/help/player-rule-book',
    },
    {
        id: '2026-12-29-interface-editor',
        date: '2026-12-29',
        audience: 'dm',
        href: '/help/dm-battle-interface',
    },
    {
        id: '2026-12-29-magic-payment-switch',
        date: '2026-12-29',
        audience: 'dm',
        href: '/help/dm-magic-payment',
    },
    {
        id: '2026-12-28-knowledge-base',
        date: '2026-12-28',
        audience: 'all',
        href: '/help',
    },
    {
        id: '2026-12-28-mana-by-weight',
        date: '2026-12-28',
        audience: 'dm',
        href: '/help/dm-magic-payment',
    },
    {
        id: '2026-12-27-action-budgets',
        date: '2026-12-27',
        audience: 'dm',
        href: '/help/dm-rule-systems',
    },
    {
        id: '2026-12-27-rules-share',
        date: '2026-12-27',
        audience: 'dm',
        href: '/help/dm-rules-share',
    },
    {
        id: '2026-12-27-rule-book',
        date: '2026-12-27',
        audience: 'player',
        href: '/help/player-rule-book',
    },
    {
        id: '2026-12-27-magic-payment',
        date: '2026-12-27',
        audience: 'dm',
        href: '/help/dm-magic-payment',
    },
    {
        id: '2026-12-26-world-interface',
        date: '2026-12-26',
        audience: 'dm',
        href: '/help/dm-world-interface',
    },
    {
        id: '2026-12-26-campaign-scales',
        date: '2026-12-26',
        audience: 'dm',
        href: '/help/dm-scales',
    },
    {
        id: '2026-12-26-battle-interface',
        date: '2026-12-26',
        audience: 'dm',
        href: '/help/dm-battle-interface',
    },
    { id: '2026-12-26-campaign-mechanics', date: '2026-12-26', audience: 'dm' },
    { id: '2026-12-25-world-object-kinds', date: '2026-12-25', audience: 'dm', href: '/help/dm-world-terrain' },
    { id: '2026-12-25-place-pictures', date: '2026-12-25', audience: 'dm' },
    { id: '2026-12-24-unseen-enemies', date: '2026-12-24', audience: 'all' },
    { id: '2026-12-24-battle-terrain-painter', date: '2026-12-24', audience: 'dm' },
    { id: '2026-12-23-fog-targets', date: '2026-12-23', audience: 'all' },
    { id: '2026-12-23-draft-safety', date: '2026-12-23', audience: 'dm' },
    {
        id: '2026-12-23-invite-code',
        date: '2026-12-23',
        audience: 'dm',
        href: '/help/dm-quickstart',
    },
    { id: '2026-12-23-character-quiz', date: '2026-12-23', audience: 'all' },
    {
        id: '2026-12-23-scenario-desk',
        date: '2026-12-23',
        audience: 'dm',
        href: '/help/dm-scenario-show',
    },
    {
        id: '2026-12-20-nested-region-map',
        date: '2026-12-20',
        audience: 'dm',
        href: '/help/dm-world-terrain',
    },
    {
        id: '2026-12-20-world-land-objects',
        date: '2026-12-20',
        audience: 'dm',
        href: '/help/dm-world-terrain',
    },
    { id: '2026-12-19-battle-terrain-stamps', date: '2026-12-19', audience: 'dm' },
    { id: '2026-12-19-map-editor-ux', date: '2026-12-19', audience: 'dm', href: '/help/dm-world-terrain' },
    {
        id: '2026-12-19-atlas-bright-tone',
        date: '2026-12-19',
        audience: 'dm',
        href: '/help/dm-world-terrain',
    },
    {
        id: '2026-12-18-campaign-call',
        date: '2026-12-18',
        audience: 'all',
        href: '/help/campaign-call',
    },
    {
        id: '2026-12-18-terrain-world',
        date: '2026-12-18',
        audience: 'dm',
        href: '/help/dm-world-terrain',
    },
    {
        id: '2026-12-17-terrain-location',
        date: '2026-12-17',
        audience: 'dm',
        href: '/help/dm-world-map',
    },
    {
        id: '2026-12-17-game-session',
        date: '2026-12-17',
        audience: 'dm',
        href: '/help/dm-game-session',
    },
    { id: '2026-12-17-maze-variety', date: '2026-12-17', audience: 'dm' },
    { id: '2026-12-16-music-library', date: '2026-12-16', audience: 'dm' },
    {
        id: '2026-12-16-show-live',
        date: '2026-12-16',
        audience: 'dm',
        href: '/help/dm-scenario-show',
    },
    {
        id: '2026-12-16-slide-layers',
        date: '2026-12-16',
        audience: 'dm',
        href: '/help/dm-scenario-show',
    },
    {
        id: '2026-12-16-slide-tools',
        date: '2026-12-16',
        audience: 'dm',
        href: '/help/dm-scenario-show',
    },
    { id: '2026-12-16-show-redesign', date: '2026-12-16', audience: 'all' },
    { id: '2026-12-16-battle-hud-frames', date: '2026-12-16', audience: 'all' },
    { id: '2026-12-16-map-editor-modes', date: '2026-12-16', audience: 'dm' },
    { id: '2026-12-16-map-look-flat', date: '2026-12-16', audience: 'dm' },
    { id: '2026-12-16-map-gen-village', date: '2026-12-16', audience: 'dm' },
    {
        id: '2026-12-15-move-outline-color',
        date: '2026-12-15',
        audience: 'all',
    },
    { id: '2026-12-14-save-states', date: '2026-12-14', audience: 'all' },
    {
        id: '2026-12-14-battle-pre-placement',
        date: '2026-12-14',
        audience: 'dm',
    },
    { id: '2026-12-14-map-toolbar', date: '2026-12-14', audience: 'dm' },
    { id: '2026-12-14-battle-polish', date: '2026-12-14', audience: 'all' },
    { id: '2026-12-13-torch-end-turn', date: '2026-12-13', audience: 'all' },
    { id: '2026-12-12-campaign-rail', date: '2026-12-12', audience: 'all' },
    { id: '2026-12-12-map-generator', date: '2026-12-12', audience: 'dm' },
    { id: '2026-12-12-map-look', date: '2026-12-12', audience: 'dm' },
    { id: '2026-12-11-maze-textures', date: '2026-12-11', audience: 'dm' },
    { id: '2026-12-11-orcs-race', date: '2026-12-11', audience: 'all' },
    {
        id: '2026-12-10-dice-style',
        date: '2026-12-10',
        audience: 'all',
        href: '/settings/dice',
    },
    { id: '2026-12-09-illusions', date: '2026-12-09', audience: 'all' },
    { id: '2026-12-09-save-again', date: '2026-12-09', audience: 'all' },
    { id: '2026-12-08-unit-spell-pages', date: '2026-12-08', audience: 'dm' },
    {
        id: '2026-12-08-units-spells-cards',
        date: '2026-12-08',
        audience: 'all',
    },
    { id: '2026-12-07-template-tiles', date: '2026-12-07', audience: 'all' },
    { id: '2026-12-07-feedback', date: '2026-12-07', audience: 'all' },
    {
        id: '2026-12-06-grim-spells-battle',
        date: '2026-12-06',
        audience: 'all',
    },
    { id: '2026-12-05-location-page', date: '2026-12-05', audience: 'all' },
    { id: '2026-12-05-demo-sandbox', date: '2026-12-05', audience: 'all' },
    { id: '2026-12-05-grim-spells-core', date: '2026-12-05', audience: 'all' },
    { id: '2026-12-05-grim-spells-body', date: '2026-12-05', audience: 'all' },
    { id: '2026-12-07-traits-lores', date: '2026-12-07', audience: 'all' },
    { id: '2026-12-06-map-spells', date: '2026-12-06', audience: 'all' },
    { id: '2026-12-05-game-clock', date: '2026-12-05', audience: 'all' },
    { id: '2026-12-04-utility-cast', date: '2026-12-04', audience: 'all' },
    { id: '2026-12-03-light', date: '2026-12-03', audience: 'all' },
    { id: '2026-12-03-off-map', date: '2026-12-03', audience: 'all' },
    { id: '2026-12-03-zones-walls', date: '2026-12-03', audience: 'all' },
    { id: '2026-12-03-weapon-spells', date: '2026-12-03', audience: 'all' },
    { id: '2026-12-03-summons-forms', date: '2026-12-03', audience: 'all' },
    { id: '2026-12-02-dice-formulas', date: '2026-12-02', audience: 'all' },
    { id: '2026-12-02-spell-filters', date: '2026-12-02', audience: 'all' },
    {
        id: '2026-12-02-forced-actions',
        date: '2026-12-02',
        audience: 'all',
    },
    {
        id: '2026-12-01-conditions-control',
        date: '2026-12-01',
        audience: 'all',
    },
    ...WHATS_NEW_HISTORY,
];

export const mergeWhatsNew = (
    core: readonly WhatsNewEntry[],
    modules: readonly WhatsNewEntry[]
): WhatsNewEntry[] =>
    [...core, ...modules].sort((a, b) => b.date.localeCompare(a.date));

export const WHATS_NEW: WhatsNewEntry[] = mergeWhatsNew(
    CORE_WHATS_NEW,
    (SYSTEM_META as readonly SystemMeta[]).flatMap((m) => m.whatsNew ?? [])
);

export const WHATS_NEW_SHOWN = WHATS_NEW.slice(0, WHATS_NEW_BUNDLED);
