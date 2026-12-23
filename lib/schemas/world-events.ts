import { z } from 'zod';

import type {
    RevealShape,
    WorldChangedEvent,
    WorldHero,
    WorldMarker,
    WorldNote,
} from '@/types/world';

/** What changed in the receiver's own `WorldView`: nothing else may ever get into it. */
export interface WorldViewPatch {
    markers?: WorldMarker[];
    goneMarkers?: string[];
    heroes?: WorldHero[];
    goneHeroes?: string[];
    notes?: WorldNote[];
    goneNotes?: string[];
    /** Added to the known ones: a walk never closes fog again. */
    reveals?: RevealShape[];
}

/** Goes to the private channel of one user. */
export const worldViewEventSchema = z.object({
    campaignId: z.string(),
    seq: z.number(),
    /** `mapId: null` = every map; without `patch` the view has to be read again. */
    view: z
        .object({
            mapId: z.string().nullable(),
            patch: z.custom<WorldViewPatch>().optional(),
        })
        .optional(),
    /** The travel log and the trails got a new entry. */
    journal: z.literal(true).optional(),
});

export type WorldViewEvent = z.infer<typeof worldViewEventSchema>;

/** Shared channel: `targeted` tells a current tab that its own part came to its private channel. */
export type SharedWorldEvent = WorldChangedEvent & { targeted?: true };
