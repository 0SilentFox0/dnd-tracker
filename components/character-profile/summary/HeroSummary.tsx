'use client';

import { ProfileProvider } from '../ProfileContext';
import { SheetRollProvider } from '../sheet/SheetRollProvider';
import { HeroSummaryBody } from './HeroSummaryBody';

import { LoadingState } from '@/components/common/states';
import { useCharacterSheetSummary } from '@/lib/hooks/characters';

export function HeroSummary({
    campaignId,
    characterId,
    inBattle,
}: {
    campaignId: string;
    characterId: string;
    inBattle: boolean;
}) {
    const { data: sheet } = useCharacterSheetSummary(campaignId, characterId);

    if (!sheet) return <LoadingState variant="cards" count={2} />;

    return (
        <ProfileProvider
            campaignId={campaignId}
            characterId={characterId}
            sheet={sheet}
            canEdit={sheet.viewer.isDM}
        >
            <SheetRollProvider>
                <HeroSummaryBody inBattle={inBattle} />
            </SheetRollProvider>
        </ProfileProvider>
    );
}
