import { createHash } from 'node:crypto';

export const DEMO_ID_SUFFIXES = {
    pages: {
        scene: 'demo-bell-scene',
        notes: 'demo-gm-notes',
        road: 'demo-road-scene',
        epilogue: 'demo-epilogue-scene',
        handouts: 'demo-handouts',
    },
    sections: {
        village: 'demo-village',
        puzzle: 'demo-puzzle',
        grove: 'demo-grove',
        finale: 'demo-finale',
        dialogue: 'demo-dialogue',
        rest: 'demo-rest',
        secret: 'demo-secret',
        prep: 'demo-prep',
        notes: 'demo-notes',
    },
    rows: {
        village: 'demo-row-village',
        puzzle: 'demo-row-puzzle',
        grove: 'demo-row-grove',
        battle: 'demo-row-battle',
        maze: 'demo-row-maze',
    },
    battles: { grove: 'demo-battle-grove', maze: 'demo-battle-maze' },
    tracks: {
        ambience: 'demo-track-ambience',
        campfire: 'demo-track-campfire',
        choir: 'demo-track-choir',
        whisper: 'demo-track-whisper',
        battle: 'demo-track-battle',
    },
    deck: 'demo-deck-listening-grove',
    deckRoad: 'demo-deck-alderwake-road',
    acquaintances: {
        mara: 'demo-npc-mara',
        ivo: 'demo-npc-ivo',
        tamsin: 'demo-npc-tamsin',
    },
    characters: {
        scout: 'demo-character-scout',
        fighter: 'demo-character-fighter',
        cleric: 'demo-character-cleric',
        rogue: 'demo-character-rogue',
    },
    quests: {
        bell: 'demo-quest-bell',
        creek: 'demo-quest-creek',
        warden: 'demo-quest-warden',
    },
    artifacts: {
        pin: 'demo-artifact-pin',
        hammer: 'demo-artifact-hammer',
        leaf: 'demo-artifact-leaf',
        ring: 'demo-artifact-ring',
        lantern: 'demo-artifact-lantern',
    },
    artifactSet: 'demo-set-three-notes',
    layers: { paths: 'demo-layer-paths' },
    session: 'demo-session-road',
    maps: {
        world: 'demo-world-root',
        alderwake: 'demo-map-alderwake',
        grove: 'demo-map-grove',
        vault: 'demo-map-vault',
    },
    markers: {
        village: 'demo-marker-village',
        grove: 'demo-marker-grove',
        zoneNorth: 'demo-zone-north',
        zoneSouth: 'demo-zone-south',
        zoneRidge: 'demo-zone-ridge',
        zoneMarsh: 'demo-zone-marsh',
        crossing: 'demo-marker-crossing',
        tower: 'demo-marker-tower',
        vault: 'demo-marker-vault',
    },
} as const;

type Deep<T> = { [K in keyof T]: T[K] extends string ? string : Deep<T[K]> };

export type DemoIds = Deep<typeof DEMO_ID_SUFFIXES> & { campaign: string };

export const scopedId = (campaignId: string, suffix: string): string =>
    `d${createHash('sha1').update(`${campaignId}:${suffix}`).digest('hex').slice(0, 24)}`;

const scoped = <T>(node: T, campaignId: string): Deep<T> =>
    (typeof node === 'string'
        ? scopedId(campaignId, node)
        : Object.fromEntries(
              Object.entries(node as object).map(([k, v]) => [
                  k,
                  scoped(v, campaignId),
              ])
          )) as Deep<T>;

export const demoIds = (campaignId: string): DemoIds => ({
    ...scoped(DEMO_ID_SUFFIXES, campaignId),
    campaign: campaignId,
});
