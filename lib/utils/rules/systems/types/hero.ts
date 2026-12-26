import type { Prisma } from '@prisma/client';

import type { AbilityKey } from '@/lib/constants/abilities';
import type { CharacterFromPrisma } from '@/lib/utils/battle/types/participant';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { AbilityGroup } from '@/types/abilities';
import type {
    AbilityPool,
    BattleParticipant,
    SpellGrant,
} from '@/types/battle';
import type { CharacterFormData } from '@/types/characters';
import type { HeroClassEntry,HeroClassRow } from '@/types/characters/hero-classes';
import type { HeroSelections } from '@/types/characters/hero-picks';
import type { Picks } from '@/types/characters/picks';
import type { PreviewScore } from '@/types/characters/quiz';
import type { FeatEntry } from '@/types/content/feats';
import type { SpellSlotProgression } from '@/types/content/races';
import type { TextRef } from '@/types/text';

/** Library rows the picks of a hero point at; a system reads its own shapes of them */
export interface HeroBuildRefs {
    classesById: Readonly<Record<string, HeroClassRow>>;
    featsById: Readonly<Record<string, FeatEntry>>;
    backgroundsById?: Readonly<Record<string, unknown>>;
}

export type HeroRaceRow = Prisma.RaceGetPayload<object>;

export interface HeroBuildInput {
    /** Stored row with the column view applied; the system reads its own columns of it */
    character: CharacterFromPrisma;
    race: HeroRaceRow | null;
    refs: HeroBuildRefs;
    rules: Ruleset;
}

/** What the stored picks make of a hero, before gear, module sources and battle state */
export interface HeroBuild {
    /** Empty = the hero lives by the flat columns of the sheet */
    classes: readonly HeroClassEntry[];
    /** What the picks give to the sheet and the spellbook; null when nothing offers a choice */
    selections: HeroSelections | null;
    /** Who offers picks to this hero, in walking order; only the system reads it, for `pendingChoices` */
    owners: readonly unknown[];
    saves: readonly AbilityKey[];
    spellcastingAbility: string | null;
    slots: Record<string, { max: number; current: number; level?: number }>;
    /** Pools of the build and of `spellGrants`; pools of items stay with the core */
    pools: Record<string, AbilityPool>;
    /** In collection order: right after the race, before gear */
    abilityGroups: readonly AbilityGroup[];
    spellGrants: readonly SpellGrant[];
    /** Runs after the passives are baked and before limit formulas */
    finalize?(p: BattleParticipant): BattleParticipant;
}

/** What a character form shows before the server derives the same from the saved row */
export interface HeroFormRules {
    /** Saves the picked classes give; the ones set by hand stay with the form */
    saves(classes: readonly Pick<HeroClassEntry, 'class'>[]): AbilityKey[];
    /** Full slot table of a hero that has none stored */
    slots(
        level: number,
        raceProgression?: SpellSlotProgression[]
    ): HeroBuild['slots'];
    /** Scores on the preview card of the creation quiz */
    scores(values: Record<AbilityKey, number>): PreviewScore[];
    /** `next` with the ability scores this base proposes after a change of class or archetype; absent = scores are only typed by hand */
    suggestScores?(
        prev: CharacterFormData,
        next: CharacterFormData,
        classesById: Record<string, HeroClassRow>
    ): CharacterFormData;
}

/** The stored columns a hero's picks live in */
export type HeroPicksRow = Partial<
    Record<
        | 'backgroundId'
        | 'backgroundChoices'
        | 'backgroundFeatPicks'
        | 'raceChoices'
        | 'feats'
        | 'classes',
        unknown
    >
>;

export interface PendingChoices {
    pending: number;
    backgroundOpen: { count: number; key: string | null };
}

export interface RuleSystemHeroBuild {
    /** Entries of the stored `classes` column; unreadable means none */
    classEntries?(
        stored: unknown,
        classesById: Record<string, HeroClassRow>
    ): HeroClassEntry[];
    form: HeroFormRules;
    resolve(input: HeroBuildInput): HeroBuild;
    /** Picks the hero still has to make, all of them and those of the background */
    pendingChoices(
        owners: HeroBuild['owners'],
        refs: Pick<HeroBuildRefs, 'featsById'>
    ): PendingChoices;
    /** What the picks of one feat gave, for the sheet */
    describePicks(feat: Pick<FeatEntry, 'choices'>, picks: Picks): TextRef[];
    /** The build of this hero reads the feat library */
    readsFeats(row: HeroPicksRow): boolean;
}
