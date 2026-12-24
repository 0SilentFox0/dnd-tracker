import {
    campaignDelete,
    campaignPost,
    systemPath,
} from '@/lib/api/systems-kit';
import type { Characteristics, LedgerEntry } from '@/systems/wfrp/rules/public';
import type { PurchaseRequest } from '@/systems/wfrpcareers/rules/advancement/plan';

export type AdvanceBody = PurchaseRequest;

export type CareerResult = { characteristics: Characteristics };

export type AdvanceResult = {
    characteristics: Characteristics;
    experience: number;
    available: number;
    entry: LedgerEntry;
    knownSpells?: string[];
};

export const advanceCharacter = (
    campaignId: string,
    characterId: string,
    body: AdvanceBody
) =>
    campaignPost<AdvanceResult>(
        campaignId,
        systemPath.character(characterId, 'advance'),
        body
    );

export const undoCharacterAdvance = (campaignId: string, characterId: string) =>
    campaignDelete<AdvanceResult>(
        campaignId,
        systemPath.character(characterId, 'advance')
    );

export const setCharacterCareer = (
    campaignId: string,
    characterId: string,
    careerId: string
) =>
    campaignPost<CareerResult>(
        campaignId,
        systemPath.character(characterId, 'career'),
        { careerId }
    );

export const advanceCharacterCareer = (
    campaignId: string,
    characterId: string,
    force?: boolean
) =>
    campaignPost<CareerResult>(
        campaignId,
        systemPath.character(characterId, 'career.advance'),
        { force }
    );

export const revertCharacterCareer = (
    campaignId: string,
    characterId: string
) =>
    campaignPost<CareerResult>(
        campaignId,
        systemPath.character(characterId, 'career.revert'),
        {}
    );

export const tickCharacterTrapping = (
    campaignId: string,
    characterId: string,
    body: { name: string; ticked: boolean }
) =>
    campaignPost<CareerResult>(
        campaignId,
        systemPath.character(characterId, 'career.trapping'),
        body
    );
