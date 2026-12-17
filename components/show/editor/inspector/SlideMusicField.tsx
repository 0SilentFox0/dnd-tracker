'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Music } from 'lucide-react';

import { TrackPicker } from '@/components/music/TrackPicker';
import { Button } from '@/components/ui/button';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { useTracks } from '@/lib/hooks/music';

export function SlideMusicField({
    campaignId,
    value,
    onChange,
}: {
    campaignId: string;
    value: string | undefined;
    onChange(trackId: string | undefined): void;
}) {
    const te = useTranslations('showEditor');

    const tp = useTranslations('music.trackPicker');

    const [open, setOpen] = useState(false);

    const { data: tracks = [] } = useTracks(campaignId);

    const title = tracks.find((x) => x.id === value)?.title;

    return (
        <div className="flex items-center gap-2 text-sm">
            <Music aria-hidden className="size-4 shrink-0 text-hud-muted" />
            <span
                className={
                    title ? 'min-w-0 flex-1 truncate' : 'flex-1 text-hud-muted'
                }
            >
                {title ?? tp('none')}
            </span>
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <Button type="button" variant="outline" size="sm">
                        {te('workspace.sections.change')}
                    </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-80">
                    <TrackPicker
                        campaignId={campaignId}
                        value={value}
                        listClassName="max-h-72"
                        onChange={(v) => {
                            onChange(v);
                            setOpen(false);
                        }}
                    />
                </PopoverContent>
            </Popover>
        </div>
    );
}
