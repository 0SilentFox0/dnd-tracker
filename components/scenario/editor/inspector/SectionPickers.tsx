'use client';

import { BattlePickerDialog } from '../dialogs/BattlePickerDialog';
import { SectionTrackDialog } from '../dialogs/SectionTrackDialog';

import { Presence } from '@/components/ui/presence';
import { MarkerPickerDialog } from '@/components/world/nav/MarkerPickerDialog';
import type { ScenarioMarkerRef } from '@/types/campaign/scenario';

export type SectionPicker = 'track' | 'battle' | 'marker';

export function SectionPickers({
    campaignId,
    trackId,
    open: picking,
    onClose,
    onPick,
}: {
    campaignId: string;
    trackId: string | undefined;
    open: SectionPicker | null;
    onClose: () => void;
    onPick: {
        track: (trackId: string | undefined) => void;
        battle: (battleId: string) => void;
        marker: (marker: ScenarioMarkerRef) => void;
    };
}) {
    const onOpenChange = (open: boolean) => !open && onClose();

    return (
        <>
            <Presence show={picking === 'track'}>
                {(open) => (
                    <SectionTrackDialog
                        campaignId={campaignId}
                        value={trackId}
                        open={open}
                        onOpenChange={onOpenChange}
                        onPick={onPick.track}
                    />
                )}
            </Presence>
            <Presence show={picking === 'battle'}>
                {(open) => (
                    <BattlePickerDialog
                        campaignId={campaignId}
                        open={open}
                        onOpenChange={onOpenChange}
                        onPick={onPick.battle}
                    />
                )}
            </Presence>
            <Presence show={picking === 'marker'}>
                {(open) => (
                    <MarkerPickerDialog
                        campaignId={campaignId}
                        open={open}
                        onOpenChange={onOpenChange}
                        onPick={onPick.marker}
                    />
                )}
            </Presence>
        </>
    );
}
