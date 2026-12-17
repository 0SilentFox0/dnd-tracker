'use client';

import { useTranslations } from 'next-intl';
import { PanelRight } from 'lucide-react';

import './show-console.css';
import { HUD_FRAME_PANEL } from '@/components/hud';
import { MarkerIcon } from '@/components/hud/icons/show';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import { LiveInkBar } from '@/components/show/stage/live/LiveInkBar';
import { ShowDeckStrip } from '@/components/show/stage/ShowDeckStrip';
import { ShowTransport } from '@/components/show/stage/ShowTransport';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { LiveInkBarModel, ShowControl } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';
import type { ShowState } from '@/types/show';

export function ShowControlBar({
    campaignId,
    show,
    control,
    compact,
    onOpenPanel,
    live,
}: {
    campaignId: string;
    show: ShowState | null;
    control: ShowControl;
    compact?: boolean;
    onOpenPanel?: () => void;
    live?: LiveInkBarModel;
}) {
    const t = useTranslations('show');

    if (compact)
        return (
            <div
                data-show-console
                className="sticky bottom-[var(--rail-bottom-active,0px)] z-20 -mx-3 -mb-3 flex items-center justify-between gap-1 border-t border-hud-rule bg-[var(--palette-panel)] px-1 py-0.5 [--hud-cell:44px]"
            >
                <ShowTransport
                    campaignId={campaignId}
                    show={show}
                    control={control}
                    size="md"
                />
                <div className="flex items-center">
                    {live && <InkPopover bar={live} />}
                    <HudToolTile
                        compact
                        icon={PanelRight}
                        label={{ name: t('rail.open') }}
                        onClick={() => onOpenPanel?.()}
                    />
                </div>
            </div>
        );

    return (
        <div
            data-show-console
            className={cn(
                HUD_FRAME_PANEL,
                'flex h-[7.5rem] min-w-0 shrink-0 items-center gap-3 px-3'
            )}
        >
            <div className="min-w-0 flex-1">
                <ShowDeckStrip
                    campaignId={campaignId}
                    show={show}
                    control={control}
                    orientation="row"
                />
            </div>
            <ShowTransport
                campaignId={campaignId}
                show={show}
                control={control}
                size="lg"
            />
            {live && <LiveInkBar bar={live} />}
        </div>
    );
}

function InkPopover({ bar }: { bar: LiveInkBarModel }) {
    const t = useTranslations('show.live.ink');

    // the trigger wraps the tile so Radix owns open/close and outside clicks
    return (
        <Popover>
            <PopoverTrigger asChild>
                <span className="inline-flex">
                    <HudToolTile
                        compact
                        icon={MarkerIcon}
                        label={{ name: t('label') }}
                        state={{ active: !!bar.mode }}
                        onClick={() => undefined}
                    />
                </span>
            </PopoverTrigger>
            <PopoverContent
                side="top"
                align="end"
                className="w-auto border-0 bg-transparent p-0 shadow-none"
            >
                <LiveInkBar bar={bar} />
            </PopoverContent>
        </Popover>
    );
}
