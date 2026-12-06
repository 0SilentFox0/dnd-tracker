import type { DemoSeedCtx } from '@/lib/server/systems/types';

type Ids = DemoSeedCtx['ids'];

const passive = (id: string, name: string, note: string) => ({
    id,
    name,
    trigger: { event: 'passive' },
    effects: [{ kind: 'note', text: note }],
});

export const demoArtifacts = (ids: Ids) =>
    [
        {
            id: ids.artifacts.pin,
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
            id: ids.artifacts.hammer,
            name: "Bellmaker's Hammer",
            description:
                'A balanced hammer whose head rings a clear spring note when it strikes true.',
            rarity: 'rare',
            slot: 'weapon',
            setId: ids.artifactSet,
            abilities: [
                passive(
                    'clear-note',
                    'Clear note',
                    'Each strike rings like a bell; creatures nearby can hear the party coming.'
                ),
            ],
        },
        {
            id: ids.artifacts.leaf,
            name: "Keeper's Silver Leaf",
            description:
                'A leaf of silver moss worked into a pendant. The grove gate answers to it.',
            rarity: 'rare',
            slot: 'amulet',
            setId: ids.artifactSet,
            abilities: [
                passive(
                    'keepers-mark',
                    "Keeper's mark",
                    'Opens the root-bound gate of the Listening Grove.'
                ),
            ],
        },
        {
            id: ids.artifacts.ring,
            name: 'Ring of Listening Roots',
            description:
                'A ring of knotted root that lets the wearer feel footsteps through the ground.',
            rarity: 'uncommon',
            slot: 'ring',
            setId: ids.artifactSet,
            abilities: [
                passive(
                    'root-sense',
                    'Root sense',
                    'Feel creatures walking within 30 feet through the ground.'
                ),
            ],
        },
        {
            id: ids.artifacts.lantern,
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

export const demoArtifactSet = (ids: Ids) =>
    ({
        id: ids.artifactSet,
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
    }) as const;
