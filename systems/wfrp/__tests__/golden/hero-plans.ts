import { type Edition, PLAYER } from './heroes';

export interface HeroPlan {
    edition: Edition;
    /** Fields of the draft body */
    draft: Record<string, unknown> & { name: string };
    experience: number;
    /** Known before the operations; the free picks of the talents are taken by these */
    knownSpells?: string[];
    equipped: Record<string, string>;
    /** `[operation, body, who]`, in order */
    steps: [string, object, string?][];
}

const ROLLS = [11, 8, 14, 9, 12, 10, 13, 15, 7, 16];

export const HEROES: HeroPlan[] = [
    {
        edition: 'canon5e',
        draft: {
            name: 'Arcanist',
            speciesId: 'Lowlander',
            career: { mode: 'rolled', careerId: 'Arcanist' },
            stats: { mode: 'rolled', rolls: ROLLS },
            talents: ['Keen Sighting', 'Hard Head', 'Sharp Mind', 'Lettered'],
            canon: {
                speciesRolled: true,
                distribution: { int: 4, wp: 2 },
                speciesSkills: [
                    'charm',
                    'cool',
                    'gossip',
                    'language:old-script',
                    'melee:basic',
                ],
                careerSkills: {
                    'channelling:magic': 3,
                    'language:rune-script': 2,
                    'lore:magic': 2,
                    perception: 1,
                },
                careerTalent: 'Minor Gift',
                careerTrappings: ['Small brass bell', 'Pointed hat'],
            },
        },
        experience: 3000,
        knownSpells: ['Spark Flick', 'Dazzle', 'Muffle'],
        equipped: { weapon: 'long-knife', armor: 'padded-jack' },
        steps: [
            ['advance', { kind: 'characteristic', key: 'wp' }, PLAYER],
            ['advance', { kind: 'skill', key: 'channelling:magic' }, PLAYER],
            ['advance', { kind: 'talent', key: 'Steadied Weave' }, PLAYER],
            ['advance', { kind: 'skill', key: 'research' }, PLAYER],
            ['advance', { kind: 'spell', key: 'Lantern Glow' }, PLAYER],
            ['advance', { kind: 'spell', key: 'Palm Flame' }, PLAYER],
            ['advance', { kind: 'spell', key: 'Ember Dart' }, PLAYER],
            ['advance.undo', {}, PLAYER],
            ['advance.undo', {}],
            ['corruption.grant', { points: 9, reason: 'a cursed book' }],
            [
                'corruption.grant',
                {
                    exposure: { degree: 'moderate', skill: 'endurance' },
                    reason: 'warpstone dust',
                },
            ],
            ['career.advance', { force: true }],
            [
                'downtime.set',
                {
                    endeavour: null,
                    endeavours: [
                        {
                            kind: 'earn',
                            params: { skill: 'charm' },
                        },
                        {
                            kind: 'train',
                            params: { kind: 'characteristic', key: 'int' },
                        },
                    ],
                },
                PLAYER,
            ],
        ],
    },
    {
        edition: 'canon5e',
        draft: {
            name: 'Sellsword',
            speciesId: 'Delver',
            career: { mode: 'choice', careerId: 'Sellsword' },
            stats: {
                mode: 'rearranged',
                rolls: ROLLS,
                arranged: [16, 15, 14, 13, 12, 11, 10, 9, 8, 7],
            },
            talents: [],
            canon: {
                distribution: { ws: 3 },
                speciesSkills: [
                    'drink',
                    'cool',
                    'endurance',
                    'melee:basic',
                    'trade:smelting',
                ],
                speciesTalents: ['Dogged Pursuit', 'Grim Resolve'],
                careerSkills: {
                    'melee:two-handed': 3,
                    'ranged:crossbow': 3,
                    dodge: 2,
                },
                careerTalent: 'Blade Practice',
                careerTrappings: ['Whetstone'],
            },
        },
        experience: 1500,
        equipped: {
            weapon: 'greatsword',
            range_weapon: 'light-crossbow',
            armor: 'chain-hauberk',
            helmet: 'open-sallet',
        },
        steps: [
            ['career.trapping', { name: 'Dice cup' }],
            ['career.trapping', { name: 'Bagpipes' }],
            ['advance', { kind: 'characteristic', key: 'ws' }, PLAYER],
            ['advance', { kind: 'talent', key: 'Formation Drill' }, PLAYER],
            ['advance', { kind: 'talent', key: 'Twin Blades' }, PLAYER],
            ['corruption.grant', { points: 2, reason: 'whispers' }],
            [
                'downtime.set',
                {
                    endeavour: null,
                    ailments: [
                        { kind: 'injury', daysLeft: 12, label: 'Broken arm' },
                        { kind: 'festering', daysLeft: 4, label: 'Festering' },
                    ],
                    endeavours: [{ kind: 'rest', params: {} }],
                },
            ],
        ],
    },
    {
        edition: 'canon5e',
        draft: {
            name: 'Highwayman',
            speciesId: 'Hearthkin',
            career: { mode: 'free', careerId: 'Highwayman' },
            stats: {
                mode: 'free',
                points: [12, 12, 8, 8, 12, 12, 8, 10, 8, 10],
            },
            talents: ['Sharp Senses', 'Winning Ways'],
            canon: {
                speciesSkills: [
                    'charm',
                    'dodge',
                    'perception',
                    'sleight-of-hand',
                    'stealth',
                ],
                careerSkills: {
                    intimidate: 3,
                    'stealth:rural': 3,
                    athletics: 2,
                },
                careerTalent: 'Looming Menace',
            },
        },
        experience: 900,
        equipped: {
            weapon: 'rapier',
            shield: 'parrying-dagger',
            range_weapon: 'matchlock-pistol',
            armor: 'boiled-jacket',
        },
        steps: [
            ['career.set', { careerId: 'Dicer' }],
            ['career.revert', {}],
            ['career.set', { careerId: 'Pathfinder', force: true }],
            ['advance', { kind: 'skill', key: 'navigation' }, PLAYER],
            [
                'downtime.set',
                {
                    endeavour: null,
                    endeavours: [
                        {
                            kind: 'earn',
                            params: { skill: 'charm', criminal: true },
                        },
                        { kind: 'custom', params: { text: 'Case the inn' } },
                    ],
                },
                PLAYER,
            ],
        ],
    },
    {
        edition: 'canon5e',
        draft: {
            name: 'Hex Caster',
            speciesId: 'Veyl',
            career: { mode: 'free', careerId: 'Hex Caster' },
            stats: { mode: 'rolled', rolls: [...ROLLS].reverse() },
            talents: [],
            canon: {
                distribution: { wp: 6 },
                speciesSkills: [
                    'cool',
                    'leadership',
                    'perception',
                    'ranged:bow',
                    'swim',
                ],
                speciesTalents: ['Sharp Mind', 'Weave Seer'],
                careerSkills: {
                    'channelling:dusk': 3,
                    charm: 2,
                    heal: 3,
                },
                careerTalent: 'Clean Incantation',
            },
        },
        experience: 2000,
        equipped: { weapon: 'cudgel', range_weapon: 'hunting-bow' },
        steps: [
            ['advance', { kind: 'spell', key: 'Spark Flick' }, PLAYER],
            ['corruption.grant', { points: 10, reason: 'a dark bargain' }],
            ['corruption.grant', { points: 10, reason: 'another one' }],
            ['corruption.grant', { points: 10, reason: 'the last one' }],
            ['pending.settle', {}, PLAYER],
            [
                'downtime.set',
                {
                    endeavour: null,
                    endeavours: [
                        { kind: 'tend', params: { patientId: 'hero-2' } },
                    ],
                },
                PLAYER,
            ],
        ],
    },
    {
        edition: 'legacy',
        draft: {
            name: 'Warden',
            speciesId: 'Thornkin',
            career: { mode: 'rolled', careerId: 'Pathfinder' },
            stats: { mode: 'rolled', rolls: ROLLS },
            talents: [],
        },
        experience: 1000,
        equipped: {
            weapon: 'spear',
            shield: 'round-shield',
            range_weapon: 'longbow',
            armor: 'leather-vest',
        },
        steps: [
            ['advance', { kind: 'characteristic', key: 't' }, PLAYER],
            ['advance', { kind: 'skill', key: 'navigation' }, PLAYER],
            ['advance', { kind: 'talent', key: 'Hale Constitution' }, PLAYER],
            ['advance', { kind: 'skill', key: 'research' }, PLAYER],
            ['career.advance', {}],
            ['corruption.grant', { points: 8, reason: 'a beast pack' }],
            [
                'downtime.set',
                {
                    endeavour: {
                        kind: 'train',
                        params: { kind: 'skill', key: 'navigation' },
                    },
                },
                PLAYER,
            ],
        ],
    },
];

/** Corruption and an ailment brought back from a battle, waiting for the settle step */
export const PENDING = {
    wfrpPending: {
        corruption: 2,
        ailments: [{ kind: 'disease', op: 'add', label: 'Pox', days: 6 }],
    },
};
