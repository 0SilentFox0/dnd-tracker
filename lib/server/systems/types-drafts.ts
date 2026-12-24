import type { NextResponse } from 'next/server';

import type { AbilityKey } from '@/lib/constants/abilities';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';
import type { CharacterFromPrisma } from '@/lib/utils/battle/types/participant';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { DraftInput } from '@/types/characters';
import type { StartingKit } from '@/types/choices';

export type DraftEditInitial = Pick<DraftInput, 'choices' | 'classSkills'> & {
    scores: Record<AbilityKey, number>;
};

/** Columns of a pending draft its edit form starts from */
export type DraftEditRow = Pick<
    CharacterFromPrisma,
    | AbilityKey
    | 'campaignId'
    | 'race'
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
    /** Gear an approved draft gets: rows are loaded before the transaction, the reader takes the locked draft; absent = none */
    kit?(input: {
        campaignId: string;
        rules: Ruleset;
    }): Promise<(draft: { classes: unknown }) => StartingKit | null>;
    /** Form values of a pending draft that differ from the stored row; goes with the core draft form (no `creation` on the rules side) */
    editInitial?(row: DraftEditRow, rules: Ruleset): Promise<DraftEditInitial>;
}
