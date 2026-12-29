import type { OnboardingHintDef } from '@/lib/onboarding/types';

const list: OnboardingHintDef[] = [
    { id: 'dm.races', audience: 'dm', helpSlug: 'dm-world' },
    { id: 'dm.skill-trees', audience: 'dm', helpSlug: 'dm-world' },
    { id: 'dm.skills', audience: 'dm', helpSlug: 'dm-world' },
    { id: 'dm.units', audience: 'dm', helpSlug: 'dm-units-balance' },
    { id: 'dm.class-map', audience: 'dm', helpSlug: 'dm-world' },
    { id: 'dm.spells', audience: 'dm', helpSlug: 'dm-world' },
    { id: 'dm.artifacts', audience: 'dm', helpSlug: 'dm-world' },
    { id: 'dm.battles', audience: 'dm', helpSlug: 'dm-battle' },
    { id: 'dm.battle-setup', audience: 'dm', helpSlug: 'dm-units-balance' },
    { id: 'dm.grid-calibration', audience: 'dm', helpSlug: 'dm-units-balance' },
    { id: 'dm.map-walls', audience: 'dm', helpSlug: 'dm-battle' },
    { id: 'dm.maps', audience: 'dm', helpSlug: 'dm-battle' },
    { id: 'dm.map-generator', audience: 'dm', helpSlug: 'dm-battle' },
    { id: 'dm.battle-scene', audience: 'dm', helpSlug: 'dm-battle' },
    {
        id: 'dm.battle-interface',
        audience: 'dm',
        helpSlug: 'dm-battle-interface',
    },
    { id: 'dm.scenario', audience: 'dm', helpSlug: 'dm-scenario-show' },
    { id: 'dm.graph', audience: 'dm', helpSlug: 'dm-scenario-show' },
    { id: 'dm.summaries', audience: 'dm', helpSlug: 'dm-scenario-show' },
    { id: 'dm.show', audience: 'dm', helpSlug: 'dm-scenario-show' },
    {
        id: 'dm.world-lore',
        audience: 'dm',
        helpSlug: 'dm-world-lore',
        textsAt: 'ruleBook.lore.hint',
    },
    { id: 'dm.world', audience: 'dm', helpSlug: 'dm-world-map' },
    {
        id: 'dm.world-interface',
        audience: 'dm',
        helpSlug: 'dm-world-interface',
    },
    {
        id: 'dm.compendium-import',
        audience: 'dm',
        helpSlug: 'compendium-import',
    },
    { id: 'player.world', audience: 'player', helpSlug: 'player-world-map' },
    {
        id: 'player.character',
        audience: 'player',
        helpSlug: 'player-quickstart',
    },
    { id: 'player.draft', audience: 'player', helpSlug: 'player-quickstart' },
    { id: 'player.battle', audience: 'player', helpSlug: 'player-battle' },
    { id: 'battle.map-doors', audience: 'all', helpSlug: 'dm-battle' },
    { id: 'profile.avatar', audience: 'all' },
];

export const HINTS: Record<string, OnboardingHintDef> = Object.fromEntries(
    list.map((h) => [h.id, h])
);
