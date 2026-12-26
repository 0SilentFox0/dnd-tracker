import type { NextResponse } from 'next/server';

import type { AbilityKey } from '@/lib/constants/abilities';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';
import type { CharacterFromPrisma } from '@/lib/utils/battle/types/participant';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { StartingKit } from '@/types/characters/picks';

/** Columns of a pending draft its edit form starts from */
export type DraftEditRow = Pick<
    CharacterFromPrisma,
    | AbilityKey
    | 'campaignId'
    | 'name'
    | 'race'
    | 'class'
    | 'archetype'
    | 'alignment'
    | 'background'
    | 'avatar'
    | 'primaryAbility'
    | 'goals'
    | 'skills'
    | 'classes'
    | 'feats'
    | 'raceChoices'
    | 'backgroundId'
    | 'backgroundChoices'
    | 'backgroundFeatPicks'
>;

/** Player drafts of a base; without the slot players cannot draft a hero */
export interface SystemDrafts {
    create(
        request: Request,
        campaign: CampaignAccessResult['campaign'],
        access: CampaignAccessResult
    ): Promise<NextResponse>;
    update(
        request: Request,
        campaignId: string,
        characterId: string,
        access: CampaignAccessResult
    ): Promise<NextResponse>;
    /** The system's `DraftForm` opens with a ready hero for `initial: 'generate'` */
    generates?: true;
    /** Gear an approved draft gets: rows are loaded before the transaction, the reader takes the locked draft; absent = none */
    kit?(input: {
        campaignId: string;
        rules: Ruleset;
    }): Promise<(draft: { classes: unknown }) => StartingKit | null>;
    /** Slugs a starting package may offer; a player sees the art of these and of common gear only */
    kitArtifacts?(campaignId: string): Promise<string[]>;
    /** `initial` of the system's `DraftForm` for a pending draft; a `creation` system edits the identity only */
    editInitial?(row: DraftEditRow, rules: Ruleset): Promise<unknown>;
}
