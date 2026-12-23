'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { MapPin, Music } from 'lucide-react';

import { SectionTrackDialog } from '../dialogs/SectionTrackDialog';
import { OrderButtons } from './OrderButtons';

import { HudButton } from '@/components/hud';
import { MarkerChip } from '@/components/scenario/chips/MarkerChip';
import { SectionIcon } from '@/components/scenario/chips/SectionIcon';
import { SectionTrackChip } from '@/components/scenario/chips/SectionTrackChip';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Presence } from '@/components/ui/presence';
import { MarkerPickerDialog } from '@/components/world/nav/MarkerPickerDialog';
import { SECTION_ICON_KEYS } from '@/lib/constants/scenario';
import { sectionIcon } from '@/lib/utils/scenario/section-icon';
import type {
    ScenarioMarkerRef,
    ScenarioSection,
    SectionIconKey,
} from '@/types/scenario';

type Actions = {
    onTitle: (title: string) => void;
    onMove: (dir: -1 | 1) => void;
    onRemove: () => void;
    onIcon: (icon: SectionIconKey | undefined) => void;
    onMarker: (marker: ScenarioMarkerRef | undefined) => void;
    onTrack: (trackId: string | undefined) => void;
};

export function SectionHeaderEditor({
    campaignId,
    section,
    actions,
}: {
    campaignId: string;
    section: ScenarioSection;
    actions: Actions;
}) {
    const t = useTranslations('scenario.sectionHeader');

    const tIcons = useTranslations('scenario.sectionIcons');

    const [picking, setPicking] = useState(false);

    const [pickingTrack, setPickingTrack] = useState(false);

    return (
        <h2 className="sb-sec-edit">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <HudButton
                        type="button"
                        className="toggle sb-icon-pick"
                        aria-label={t('icon', {
                            icon: section.icon
                                ? tIcons(section.icon)
                                : t('auto'),
                        })}
                    >
                        <SectionIcon
                            name={sectionIcon(section)}
                            className="sb-sec-icon"
                        />
                    </HudButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                    <DropdownMenuItem
                        onSelect={() => actions.onIcon(undefined)}
                    >
                        {t('autoItem')}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    {SECTION_ICON_KEYS.map((key) => (
                        <DropdownMenuItem
                            key={key}
                            onSelect={() => actions.onIcon(key)}
                        >
                            <SectionIcon name={key} className="size-4" />{' '}
                            {tIcons(key)}
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
            <Input
                aria-label={t('title')}
                value={section.title}
                maxLength={200}
                onChange={(e) => actions.onTitle(e.target.value)}
                style={{
                    font: 'inherit',
                    background: 'transparent',
                    color: 'inherit',
                    border: 0,
                    flex: 1,
                    minWidth: 0,
                }}
            />
            {section.marker ? (
                <MarkerChip
                    campaignId={campaignId}
                    marker={section.marker}
                    onRemove={() => actions.onMarker(undefined)}
                />
            ) : (
                <HudButton
                    type="button"
                    className="toggle"
                    aria-label={t('bindMarker')}
                    onClick={() => setPicking(true)}
                >
                    <MapPin className="size-3.5" />
                </HudButton>
            )}
            {section.trackId && (
                <SectionTrackChip
                    campaignId={campaignId}
                    trackId={section.trackId}
                    onRemove={() => actions.onTrack(undefined)}
                />
            )}
            <HudButton
                type="button"
                className="toggle"
                aria-label={t('bindTrack')}
                onClick={() => setPickingTrack(true)}
            >
                <Music className="size-3.5" />
            </HudButton>
            <Presence show={pickingTrack}>
                {(open) => (
                    <SectionTrackDialog
                        campaignId={campaignId}
                        value={section.trackId}
                        open={open}
                        onOpenChange={setPickingTrack}
                        onPick={actions.onTrack}
                    />
                )}
            </Presence>
            <Presence show={picking}>
                {(open) => (
                    <MarkerPickerDialog
                        campaignId={campaignId}
                        open={open}
                        onOpenChange={setPicking}
                        onPick={actions.onMarker}
                    />
                )}
            </Presence>
            <OrderButtons
                labels={{
                    up: t('up', { title: section.title }),
                    down: t('down', { title: section.title }),
                    remove: t('remove', { title: section.title }),
                }}
                onMove={actions.onMove}
                onRemove={actions.onRemove}
            />
        </h2>
    );
}
