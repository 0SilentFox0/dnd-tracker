import {
    callout,
    DEMO_IDS,
    doc,
    mentionOf,
    p,
    text,
} from '@/data/example-demo-content';
import type { ScenarioContent } from '@/types/scenario';

export const DEMO_TRACKS = [
    {
        id: DEMO_IDS.tracks.campfire,
        title: 'Campfire in the Forest',
        youtubeId: '8KrLtLr-Gy8',
    },
    {
        id: DEMO_IDS.tracks.choir,
        title: 'Choir of the Grove',
        youtubeId: '1FRMWSraCfY',
    },
    {
        id: DEMO_IDS.tracks.whisper,
        title: 'Whispers in the Roots',
        youtubeId: '8T-f-e6hZZg',
    },
    {
        id: DEMO_IDS.tracks.battle,
        title: 'Epic Evil 2',
        youtubeId: '4NDfNmfdhTM',
    },
] as const;

const passive = (id: string, name: string, note: string) => ({
    id,
    name,
    trigger: { event: 'passive' },
    effects: [{ kind: 'note', text: note }],
});

export const DEMO_ARTIFACTS = [
    {
        id: DEMO_IDS.artifacts.pin,
        name: "Ivo's Tuning Pin",
        description:
            'A small brass pin Ivo Pell uses to tune bells. Pressed against a damaged fork, it hums the missing note.',
        rarity: 'uncommon',
        slot: 'item',
        abilities: [
            passive(
                'tuning-pin',
                'Missing note',
                'Can calm the Briar Warden when pressed to the broken fork.'
            ),
        ],
    },
    {
        id: DEMO_IDS.artifacts.hammer,
        name: "Bellmaker's Hammer",
        description:
            'A balanced hammer whose head rings a clear spring note when it strikes true.',
        rarity: 'rare',
        slot: 'weapon',
        setId: DEMO_IDS.artifactSet,
        abilities: [
            passive(
                'clear-note',
                'Clear note',
                'Each strike rings like a bell; creatures nearby can hear the party coming.'
            ),
        ],
    },
    {
        id: DEMO_IDS.artifacts.leaf,
        name: "Keeper's Silver Leaf",
        description:
            'A leaf of silver moss worked into a pendant. The grove gate answers to it.',
        rarity: 'rare',
        slot: 'amulet',
        setId: DEMO_IDS.artifactSet,
        abilities: [
            passive(
                'keepers-mark',
                "Keeper's mark",
                'Opens the root-bound gate of the Listening Grove.'
            ),
        ],
    },
    {
        id: DEMO_IDS.artifacts.ring,
        name: 'Ring of Listening Roots',
        description:
            'A ring of knotted root that lets the wearer feel footsteps through the ground.',
        rarity: 'uncommon',
        slot: 'ring',
        setId: DEMO_IDS.artifactSet,
        abilities: [
            passive(
                'root-sense',
                'Root sense',
                'Feel creatures walking within 30 feet through the ground.'
            ),
        ],
    },
    {
        id: DEMO_IDS.artifacts.lantern,
        name: 'Silverglass Lantern',
        description:
            'A lantern that casts light without a reflection. Tamsin saw one cross the creek against the wind.',
        rarity: 'uncommon',
        slot: 'item',
        abilities: [
            passive(
                'silver-light',
                'Reflectionless light',
                'Sheds dim silver light in a 20-foot radius.'
            ),
        ],
    },
] as const;

export const DEMO_ARTIFACT_SET = {
    id: DEMO_IDS.artifactSet,
    name: 'Keeper of the Three Notes',
    description:
        "The hammer, the leaf and the ring once belonged to Alderwake's first bellmakers. Together they sound a full triad.",
    abilities: [
        passive(
            'three-notes',
            'Triad',
            'With all three pieces worn, the Briar Warden treats the wearer as a keeper.'
        ),
    ],
} as const;

export const DEMO_QUESTS = [
    {
        id: DEMO_IDS.quests.bell,
        title: 'Restore the silent bell',
        description:
            "Alderwake's three bells have gone mute. Find out why and make the village ring again.",
        kind: 'main',
        status: 'active',
        visible: true,
        notes: 'Ivo suspects the broken fork beyond the creek.',
        reward: 'The thanks of Alderwake and the Bellmaker’s Hammer',
        markerId: DEMO_IDS.markers.village,
        objectives: [
            { title: 'Speak with Ivo Pell and Tamsin Reed', completed: true },
            { title: 'Solve the three listening bowls', completed: false },
            { title: 'Quiet or repair the Briar Warden', completed: false },
        ],
    },
    {
        id: DEMO_IDS.quests.creek,
        title: 'Cross Silver Creek',
        description:
            'Tamsin saw a lantern cross the creek without a reflection. Find a safe crossing.',
        kind: 'side',
        status: 'completed',
        visible: true,
        notes: '',
        reward: 'Silverglass Lantern',
        markerId: DEMO_IDS.markers.crossing,
        objectives: [
            { title: 'Find the old stone crossing', completed: true },
            { title: 'Follow the lantern light to the grove', completed: true },
        ],
    },
    {
        id: DEMO_IDS.quests.warden,
        title: 'Who built the Warden?',
        description:
            'The first bellmakers built the Warden to guard the spring. Mara knows more than she says.',
        kind: 'main',
        status: 'active',
        visible: false,
        notes: 'Reveal only after the party meets Mara in the grove.',
        reward: 'Keeper of the Three Notes set',
        markerId: DEMO_IDS.markers.vault,
        objectives: [
            { title: "Read Mara's hidden warning", completed: false },
            { title: 'Reach the dais in the Root Vault', completed: false },
        ],
    },
] as const;

type Resolver = {
    unit: (name: string) => string;
    spell: (name: string) => string;
};

const mention = mentionOf;

export function demoExtraPages({ unit, spell }: Resolver): Array<{
    id: string;
    kind: 'scene' | 'note';
    title: string;
    subtitle: string;
    sortOrder: number;
    searchText: string;
    content: ScenarioContent;
}> {
    const road: ScenarioContent = {
        legend: [],
        sections: [
            {
                id: 'demo-road-bazaar',
                title: 'The Alderwake bazaar',
                played: false,
                icon: 'prep',
                marker: {
                    mapId: DEMO_IDS.maps.world,
                    markerId: DEMO_IDS.markers.village,
                },
                rows: [
                    {
                        id: 'demo-road-row-bazaar',
                        story: doc(
                            p(
                                text('Stalls sell lamp oil, rope and bell wire. '),
                                mention(
                                    'acquaintance',
                                    DEMO_IDS.acquaintances.ivo,
                                    'Ivo Pell'
                                ),
                                text(' lends the party '),
                                mention(
                                    'artifact',
                                    DEMO_IDS.artifacts.pin,
                                    "Ivo's Tuning Pin"
                                ),
                                text(' and warns that a '),
                                mention('unit', unit('Scout'), 'Scout'),
                                text(' went into the wood and has not returned.')
                            ),
                            callout(
                                'artifact',
                                'Tuning pin',
                                'A brass pin that hums the missing note.'
                            )
                        ),
                        notes: doc(
                            p(
                                text(
                                    'Ivo prices fairly. Let heroes haggle or trade stories for supplies.'
                                )
                            )
                        ),
                    },
                ],
            },
            {
                id: 'demo-road-crossing',
                title: 'The old stone crossing',
                played: false,
                icon: 'journey',
                marker: {
                    mapId: DEMO_IDS.maps.world,
                    markerId: DEMO_IDS.markers.crossing,
                },
                rows: [
                    {
                        id: 'demo-road-row-crossing',
                        story: doc(
                            p(
                                text('A moss-covered crossing lies where the creek bends. '),
                                mention(
                                    'acquaintance',
                                    DEMO_IDS.acquaintances.tamsin,
                                    'Tamsin Reed'
                                ),
                                text(' points out a lantern, the '),
                                mention(
                                    'artifact',
                                    DEMO_IDS.artifacts.lantern,
                                    'Silverglass Lantern',
                                ),
                                text(', abandoned on a flat stone.')
                            ),
                            callout(
                                'check',
                                'Safe passage',
                                'A DC 10 Wisdom (Survival) check finds the dry stones.'
                            )
                        ),
                        notes: doc(),
                    },
                ],
            },
            {
                id: 'demo-road-tower',
                title: 'The old bell tower',
                played: false,
                icon: 'secret',
                marker: {
                    mapId: DEMO_IDS.maps.world,
                    markerId: DEMO_IDS.markers.tower,
                },
                rows: [
                    {
                        id: 'demo-road-row-tower',
                        slide: {
                            deckId: DEMO_IDS.deckRoad,
                            slideId: 'road-tower',
                        },
                        story: doc(
                            p(
                                text('Inside the ruined tower hangs a cracked bell. '),
                                mention(
                                    'character',
                                    DEMO_IDS.characters.scout,
                                    'Lark'
                                ),
                                text(' notices fresh marks of a tuning fork on the stones.')
                            )
                        ),
                        notes: doc(
                            p(
                                text(
                                    'The marks lead north to the Listening Grove.',
                                    { type: 'secret' }
                                )
                            )
                        ),
                    },
                ],
            },
        ],
    };

    const epilogue: ScenarioContent = {
        legend: [],
        sections: [
            {
                id: 'demo-epi-warden',
                title: 'The Warden speaks',
                played: false,
                icon: 'dialogue',
                marker: {
                    mapId: DEMO_IDS.maps.world,
                    markerId: DEMO_IDS.markers.vault,
                },
                rows: [
                    {
                        id: 'demo-epi-row-warden',
                        battleId: DEMO_IDS.battles.grove,
                        story: doc(
                            p(
                                text('The '),
                                mention('unit', unit('Treant'), 'Briar Warden'),
                                text(
                                    ' lowers its branches. It recognises the three keeper marks: '
                                ),
                                mention(
                                    'artifact',
                                    DEMO_IDS.artifacts.hammer,
                                    "Bellmaker's Hammer"
                                ),
                                text(', '),
                                mention(
                                    'artifact',
                                    DEMO_IDS.artifacts.leaf,
                                    "Keeper's Silver Leaf"
                                ),
                                text(' and '),
                                mention(
                                    'artifact',
                                    DEMO_IDS.artifacts.ring,
                                    'Ring of Listening Roots'
                                ),
                                text('.')
                            )
                        ),
                        notes: doc(
                            p(
                                text(
                                    'If the party wears all three, the Warden stands down.'
                                )
                            )
                        ),
                    },
                ],
            },
            {
                id: 'demo-epi-lich',
                title: 'The echo below the vault',
                played: false,
                icon: 'battle',
                marker: {
                    mapId: DEMO_IDS.maps.world,
                    markerId: DEMO_IDS.markers.vault,
                },
                rows: [
                    {
                        id: 'demo-epi-row-lich',
                        battleId: DEMO_IDS.battles.maze,
                        story: doc(
                            p(
                                text('A '),
                                mention('unit', unit('Lich'), 'lich'),
                                text(
                                    ' is bound to the vault by the same notes. Lark can set an '
                                ),
                                mention('spell', spell('Alarm'), 'Alarm'),
                                text(' ward at the entrance while the party closes in.')
                            )
                        ),
                        notes: doc(),
                    },
                ],
            },
            {
                id: 'demo-epi-bell',
                title: 'The bell rings again',
                played: false,
                icon: 'rest',
                rows: [
                    {
                        id: 'demo-epi-row-bell',
                        story: doc(
                            p(
                                text('Back in Alderwake, '),
                                mention(
                                    'acquaintance',
                                    DEMO_IDS.acquaintances.mara,
                                    'Mara Venn'
                                ),
                                text(' stands beside Ivo as the three bells ring the old triad.')
                            )
                        ),
                        notes: doc(),
                    },
                ],
            },
        ],
    };

    const handouts: ScenarioContent = {
        legend: [],
        sections: [
            {
                id: 'demo-handouts-rumours',
                title: 'Rumours in Alderwake',
                played: false,
                icon: 'prep',
                marker: {
                    mapId: DEMO_IDS.maps.world,
                    markerId: DEMO_IDS.markers.village,
                },
                rows: [
                    {
                        id: 'demo-handouts-row-rumours',
                        story: doc(
                            {
                                type: 'bulletList',
                                content: [
                                    {
                                        type: 'listItem',
                                        content: [
                                            p(
                                                text(
                                                    'The bells fell silent the night the spring dried.'
                                                )
                                            ),
                                        ],
                                    },
                                    {
                                        type: 'listItem',
                                        content: [
                                            p(
                                                text('Mara Venn was last seen walking toward '),
                                                mention(
                                                    'marker',
                                                    DEMO_IDS.markers.grove,
                                                    'the Listening Grove'
                                                ),
                                                text('.')
                                            ),
                                        ],
                                    },
                                    {
                                        type: 'listItem',
                                        content: [
                                            p(
                                                text('Travellers hear a fourth note near '),
                                                mention(
                                                    'marker',
                                                    DEMO_IDS.markers.vault,
                                                    'the Root Vault'
                                                ),
                                                text('.')
                                            ),
                                        ],
                                    },
                                ],
                            }
                        ),
                        notes: doc(),
                    },
                ],
            },
        ],
    };

    const row = (
        id: string,
        kind: 'scene' | 'note',
        title: string,
        subtitle: string,
        sortOrder: number,
        content: ScenarioContent,
        searchText: string
    ) => ({ id, kind, title, subtitle, sortOrder, content, searchText });

    return [
        row(
            DEMO_IDS.pages.road,
            'scene',
            'The Road to the Grove',
            'Supplies, a crossing and a ruined tower',
            2,
            road,
            'Alderwake bazaar Ivo Tamsin crossing lantern bell tower Lark'
        ),
        row(
            DEMO_IDS.pages.epilogue,
            'scene',
            'Echoes of the Warden',
            'Keeper marks, the lich and the ringing bell',
            3,
            epilogue,
            'Warden Treant hammer leaf ring lich Mara bell'
        ),
        row(
            DEMO_IDS.pages.handouts,
            'note',
            'Handouts and rumours',
            'What the village says',
            4,
            handouts,
            'rumours handouts Alderwake grove vault'
        ),
    ];
}
