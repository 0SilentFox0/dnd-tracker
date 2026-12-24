import type { Prisma } from '@prisma/client';
import type { z } from 'zod';

import type { DemoHero } from '@/lib/schemas/demo-pack';
import type { CreateCharacterInput } from '@/lib/server/characters/core/create-character-schema';
import type { updateCharacterSchema } from '@/lib/server/characters/core/update-character-schema';
import type {
    CampaignSpellContext,
    CharacterFromPrisma,
} from '@/lib/utils/battle/types/participant';
import type { ChoiceRefs } from '@/lib/utils/characters/choices/owners';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type {
    HeroBuildRefs,
    HeroRaceRow,
} from '@/lib/utils/rules/systems/types-hero';
import type { ChoicesState, Picks, StartingKit } from '@/types/choices';

/** Scalar columns of the hero row the build decides; the core writes them over the fields of the body */
export type HeroColumns = {
    [K in Prisma.CharacterScalarFieldEnum]?: Prisma.CharacterUncheckedCreateInput[K];
};

/** Tables the build reads its refs from inside a write */
export type HeroDb = Pick<
    Prisma.TransactionClient,
    | 'race'
    | 'gameClass'
    | 'feat'
    | 'spell'
    | 'background'
    | 'battleParticipant'
>;

export interface HeroWriteCtx {
    campaign: { id: string; maxLevel: number; rules: Ruleset };
    isDM: boolean;
    /** Transaction of the write; absent = the cached library */
    db?: HeroDb;
}

export interface HeroCreateInput extends HeroWriteCtx {
    data: CreateCharacterInput;
}

export interface HeroPatchInput extends HeroWriteCtx {
    data: z.infer<typeof updateCharacterSchema>;
    /** Stored row with the column view applied */
    current: Omit<CharacterFromPrisma, 'inventory'>;
    rng?: () => number;
}

export interface HeroDemoInput {
    hero: Pick<DemoHero, 'name' | 'level' | 'subclass' | 'spellcastingAbility'>;
    classId: string;
    choices: Picks;
    rules: Ruleset;
    maxLevel: number;
}

export interface HeroCreateResult {
    columns: HeroColumns;
    /** Gear the picks give on creation */
    kit: StartingKit | null;
}

/** Server half of `heroBuild`: loads its rows and turns a write into stored columns; throws ContentError on picks the rules refuse */
export interface SystemHeroServer {
    /** Rows an edit is checked against: every state the edit compares, spells included */
    loadRefs(input: {
        campaignId: string;
        race: string;
        rules: Ruleset;
        states: readonly ChoicesState[];
        db?: HeroDb;
    }): Promise<ChoiceRefs>;
    /** Rows of `heroBuild.resolve`; what the battle context already holds is not read again */
    loadBuildRefs(input: {
        character: CharacterFromPrisma;
        race: HeroRaceRow | null;
        rules: Ruleset;
        context?: CampaignSpellContext;
    }): Promise<HeroBuildRefs>;
    onCreate(input: HeroCreateInput): Promise<HeroCreateResult>;
    /** `level` in the result = the build decides it itself: the level of the body is ignored and no level resets run. Seen level, level limits and resets of a plain level stay with the core */
    onPatch(input: HeroPatchInput): Promise<HeroColumns>;
    /** Columns of a hero of the demo pack, read from the rows seeded in the same transaction */
    demoColumns?(
        tx: Pick<Prisma.TransactionClient, 'gameClass'>,
        input: HeroDemoInput
    ): Promise<HeroColumns>;
}
