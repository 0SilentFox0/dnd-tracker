import { z } from 'zod';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { PAGE_KINDS } from '@/lib/constants/campaign/scenario';
import { LOCATION_TEMPLATE_KEYS } from '@/lib/constants/campaign/world-location-templates';
import { loreChaptersSchema } from '@/lib/schemas/campaign/lore';
import { questSchema } from '@/lib/schemas/campaign/quests';
import {
    richDocSchemaWith,
    scenarioContentSchema,
} from '@/lib/schemas/campaign/scenario';
import { slidesSchema } from '@/lib/schemas/campaign/show';
import { createWorldMarkerSchema } from '@/lib/schemas/campaign/world';
import { hexColorSchema } from '@/lib/schemas/common';
import { battleMapSchema } from '@/lib/schemas/maps/battle-map-config';
import { PicksSchema } from '@/lib/utils/common/records/picks-schema';

const text = z.string().trim().min(1);

const demoRef = (group: string) =>
    z.string().regex(new RegExp(`^demo:${group}\\.\\w+$`));

const asset = z.string().startsWith('/');

const hoursAgo = z.number().positive();

const flags = z.record(z.string(), z.literal(true));

const count = z.number().int().nonnegative();

const heroSchema = z.strictObject({
    id: demoRef('characters'),
    name: text,
    race: text,
    background: text,
    class: text,
    subclass: text,
    level: z.number().int().min(1).max(20),
    // the ranger is built by `rangerAtLevel20`: its spells are picked from the class list
    choices: z.union([PicksSchema, z.literal('ranger-20')]),
    scores: z.record(z.enum(ABILITY_KEYS), z.number().int().min(1).max(30)),
    armorClass: count,
    initiative: z.number().int(),
    savingThrows: flags,
    skills: flags,
    languages: z.array(text),
    spellcastingAbility: z.enum(ABILITY_KEYS).optional(),
    backgroundChoices: PicksSchema,
    raceChoices: PicksSchema.optional(),
});

const scenarioSchema = z.strictObject({
    arc: text,
    pages: z.array(
        z.strictObject({
            id: demoRef('pages'),
            kind: z.enum(PAGE_KINDS),
            title: text,
            subtitle: text,
            searchText: text,
            content: scenarioContentSchema,
        })
    ),
    decks: z.array(
        z.strictObject({
            id: z.enum(['demo:deck', 'demo:deckRoad']),
            title: text,
            scenarioPageId: demoRef('pages'),
            slides: slidesSchema,
        })
    ),
    acquaintances: z.array(
        z.strictObject({
            id: demoRef('acquaintances'),
            kind: z.literal('npc'),
            name: text,
            description: text,
            sourcePageId: demoRef('pages'),
            sourceSectionId: demoRef('sections'),
        })
    ),
});

const loreSchema = richDocSchemaWith(() => false, 'demo.locationImage');

const worldMapFields = {
    id: demoRef('maps'),
    name: text,
    imageUrl: asset,
    width: count,
    height: count,
};

const worldSchema = z.strictObject({
    map: z.strictObject({
        ...worldMapFields,
        fogEnabled: z.boolean(),
        revealRadius: z.number().min(0).max(1),
    }),
    layers: z.array(
        z.strictObject({
            id: demoRef('layers'),
            name: text,
            color: hexColorSchema(),
            visibility: z.literal('all'),
        })
    ),
    markers: z.array(
        createWorldMarkerSchema.safeExtend({
            id: demoRef('markers'),
            alwaysVisible: z.boolean().optional(),
            dmNote: text.optional(),
        })
    ),
    places: z.array(
        z.strictObject({
            ...worldMapFields,
            parentMarkerId: demoRef('markers'),
        })
    ),
    locations: z.array(
        z.strictObject({
            markerId: demoRef('markers'),
            bannerUrl: asset,
            kind: z.enum(LOCATION_TEMPLATE_KEYS),
            lore: loreSchema,
            facts: z.strictObject({
                tags: z.array(text),
                fields: z.array(z.strictObject({ key: text, value: text })),
                text: loreSchema,
            }),
        })
    ),
    session: z.strictObject({
        id: z.literal('demo:session'),
        name: text,
        description: text,
        color: hexColorSchema(),
        hoursAgo,
    }),
    /** The party walks from marker to marker; the first step enters the map */
    travel: z
        .array(
            z.strictObject({
                kind: z.enum(['enter', 'travel', 'rest']),
                to: demoRef('markers'),
                rest: z.enum(['short', 'long']).optional(),
                hoursAgo,
            })
        )
        .min(1),
    notes: z.array(
        z.strictObject({
            markerId: demoRef('markers'),
            characterId: demoRef('characters'),
            visibility: z.enum(['public', 'private']),
            text,
        })
    ),
});

const battleSchema = z.strictObject({
    id: demoRef('battles'),
    name: text,
    description: text,
    heroes: z.array(demoRef('characters')).min(1),
    units: z.array(
        z.strictObject({
            id: z.string().startsWith('srd:units.'),
            side: z.enum(['ally', 'enemy']),
            quantity: z.number().int().min(2).optional(),
        })
    ),
    map: battleMapSchema,
});

/** `extras` of the internal pack `demo-5e`; ids are the tokens of `lib/server/demo/seed/tokens.ts` */
export const DemoPackSchema = z.strictObject({
    campaign: z.strictObject({
        name: text,
        description: text,
        credits: text,
        maxLevel: z.number().int().min(1).max(20),
    }),
    heroes: z.array(heroSchema).min(1),
    scenario: scenarioSchema,
    world: worldSchema,
    battles: z.array(battleSchema),
    quests: z.array(questSchema.extend({ id: demoRef('quests') })),
    tracks: z.array(
        z.strictObject({
            id: demoRef('tracks'),
            title: text,
            category: text,
            youtubeId: z.string().regex(/^[\w-]{11}$/),
        })
    ),
    lore: loreChaptersSchema,
});

export type DemoPack = z.infer<typeof DemoPackSchema>;
export type DemoHero = DemoPack['heroes'][number];
