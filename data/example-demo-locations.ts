import { doc, p, text } from './example-demo-content';

import type { RichDoc, RichNode } from '@/types/scenario';

export const DEMO_LOCATION_KEYS = [
    'village',
    'grove',
    'vault',
    'crossing',
    'tower',
] as const;

export type DemoLocationKey = (typeof DEMO_LOCATION_KEYS)[number];

export interface DemoLocationPage {
    bannerUrl: string;
    kind: 'village' | 'wilds' | 'dungeon' | 'landmark';
    lore: RichDoc;
    facts: {
        tags: string[];
        fields: { key: string; value: string }[];
        text: RichDoc;
    };
}

const h = (value: string): RichNode => ({
    type: 'heading',
    attrs: { level: 2 },
    content: [text(value)],
});

const secret = (value: string): RichNode => p(text(value, { type: 'secret' }));

const BANNER = '/example-demo/locations';

export const DEMO_LOCATION_PAGES: Record<DemoLocationKey, DemoLocationPage> = {
    village: {
        bannerUrl: `${BANNER}/alderwake.jpg`,
        kind: 'village',
        lore: doc(
            h('A village with a silent bell'),
            p(
                text(
                    'Alderwake clings to the edge of Briarwood, where the old creek bends around a mill whose wheel now turns in dry stones. Three bell ropes hang over the square, and none of them has rung since the fourth note went missing.'
                )
            ),
            p(
                text(
                    'Bellmaker Ivo Pell keeps his forge open day and night and trusts strangers slowly. Courier Tamsin Reed lives for the road and is the first to say she heard a bell beyond the creek.'
                )
            ),
            p(
                text(
                    'Travellers can rest here, restock, and learn the two ways to the Listening Grove: the creek path or the marked north trail.'
                )
            ),
            secret(
                "Ivo's brass tuning pin is the only thing that can silence the Briar Warden later. He will lend it if the party earns his trust or speaks Mara Venn's name with respect."
            )
        ),
        facts: {
            tags: ['Safe haven', 'Quest hub'],
            fields: [
                { key: 'Population', value: 'About 180 villagers' },
                { key: 'Elder', value: 'Ivo Pell, bellmaker' },
                { key: 'Trade', value: 'Bells, milled grain, river fish' },
                { key: 'Danger', value: 'Low: gossip, a missing person' },
            ],
            text: doc(
                p(
                    text(
                        'Inn and forge are open to the party. Prices are fair, and Ivo offers a tuning pin on loan once he trusts them.'
                    )
                )
            ),
        },
    },
    grove: {
        bannerUrl: `${BANNER}/grove.jpg`,
        kind: 'wilds',
        lore: doc(
            h('Where the wood listens'),
            p(
                text(
                    'The Listening Grove is a silver-glass clearing where every footstep returns a half-second late. Moss glows faintly along the roots and always grows toward the broken fork at the centre.'
                )
            ),
            p(
                text(
                    'Three stone bowls stand by the gate, marked with a droplet, a leaf and a mountain. Anyone who listens closely hears the grove humming three notes, with a gap where a fourth belongs.'
                )
            ),
            secret(
                'The moss points at the fork, not at the Warden: the guardian only reacts to the broken instrument. Mara Venn is bound inside the glass and knows the first bellmakers built the Warden to protect the spring.'
            )
        ),
        facts: {
            tags: ['Puzzle', 'Guardian', 'Hazard: sound'],
            fields: [
                {
                    key: 'Terrain',
                    value: 'Silver-glass clearing, ancient roots',
                },
                {
                    key: 'Creatures',
                    value: 'The Briar Warden, whispering roots',
                },
                {
                    key: 'Danger',
                    value: 'Medium: puzzle gate, Warden encounter',
                },
                { key: 'Resources', value: 'Silver moss, listening bowls' },
            ],
            text: doc(
                p(
                    text(
                        'Solve the three-bowl puzzle (droplet, leaf, mountain) to open the gate, or offer Ivo’s pin to calm the Warden.'
                    )
                )
            ),
        },
    },
    vault: {
        bannerUrl: `${BANNER}/vault.jpg`,
        kind: 'dungeon',
        lore: doc(
            h('A maze that remembers'),
            p(
                text(
                    'Beneath Thornridge, the Root Vault winds through stone and living roots. Corridors close and open again as the roots shift, so no map stays true for long.'
                )
            ),
            p(
                text(
                    'At its heart lies the chamber where the first bellmakers sealed their greatest work. The air tastes of cold metal and rain.'
                )
            ),
            secret(
                'The labyrinth mode keeps its own maze map and escape markers. The Warden waits at the heart and can be spoken to before it is fought.'
            )
        ),
        facts: {
            tags: ['Dungeon', 'Maze', 'Finale'],
            fields: [
                { key: 'Inhabitants', value: 'Root constructs, the Warden' },
                { key: 'Danger', value: 'High: shifting maze, boss encounter' },
                { key: 'Treasure', value: 'The Fourth Note' },
                { key: 'Entrance', value: 'A root-choked stair on Thornridge' },
            ],
            text: doc(
                p(
                    text(
                        'Aim for a brief climax: the maze tests nerve, the Warden tests choices.'
                    )
                )
            ),
        },
    },
    crossing: {
        bannerUrl: `${BANNER}/crossing.jpg`,
        kind: 'landmark',
        lore: doc(
            h('Moss-covered stones'),
            p(
                text(
                    'Where Silver Creek bends, a line of flat stones crosses the water. They are older than Alderwake, worn smooth, and green with moss that never dries.'
                )
            ),
            p(
                text(
                    'Travellers leave a coin on the middle stone for luck. Those who cross at dusk say the stones ring faintly underfoot.'
                )
            ),
            secret(
                'The stones were laid by the first bellmakers as a marker toward the tower and the grove; the ring underfoot is a half-remembered note.'
            )
        ),
        facts: {
            tags: ['Landmark', 'Shortcut'],
            fields: [
                { key: 'Origin', value: 'Laid by the first bellmakers' },
                {
                    key: 'Legend',
                    value: 'Crossing at dusk makes the stones ring',
                },
                { key: 'Danger', value: 'Low: slippery stones' },
            ],
            text: doc(),
        },
    },
    tower: {
        bannerUrl: `${BANNER}/tower.jpg`,
        kind: 'landmark',
        lore: doc(
            h('A bell that still hangs'),
            p(
                text(
                    'The Ruined Bell Tower stands on a rise above the creek, roofless and ivy-wrapped. A cracked bell still hangs in the frame, and the wind sometimes pulls a sour note from it.'
                )
            ),
            p(
                text(
                    'It is a good place to rest and take bearings: from the top you can see Alderwake, the creek, and the silver glint of the grove.'
                )
            ),
            secret(
                'The crack follows the exact pitch of the missing fourth note. Ringing the bell with a tuning pin held to it reveals the bearing of the Root Vault.'
            )
        ),
        facts: {
            tags: ['Landmark', 'Short rest'],
            fields: [
                {
                    key: 'Origin',
                    value: 'Built as the first bellmakers’ watch',
                },
                { key: 'Legend', value: 'The bell rings when the grove stirs' },
                { key: 'Danger', value: 'Low: loose masonry' },
            ],
            text: doc(),
        },
    },
};
