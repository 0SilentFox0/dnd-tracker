'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { LogOut } from 'lucide-react';

import { STRIP, TILE } from './strip-classes';

import { AudioDock } from '@/components/audio/AudioDock';
import { CallToolTile } from '@/components/call/CallToolTile';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

/** Left strip: the sound, and for a player the way out and the call. */
export function SoundStrip({
    campaignId,
    isDM,
    className,
}: {
    campaignId: string;
    isDM: boolean;
    className: string;
}) {
    const t = useTranslations('show');

    return (
        <div className={cn(className, STRIP)}>
            {!isDM && (
                <>
                    <TooltipProvider delayDuration={280}>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Link
                                    href={`/campaigns/${campaignId}`}
                                    aria-label={t('exit')}
                                    className={TILE}
                                >
                                    <LogOut aria-hidden />
                                </Link>
                            </TooltipTrigger>
                            <TooltipContent>{t('exit')}</TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                    <span
                        aria-hidden
                        className="mx-0.5 h-6 w-px shrink-0 bg-hud-rule"
                    />
                </>
            )}
            <AudioDock placement="bar" />
            {!isDM && <CallToolTile variant="showStage" />}
        </div>
    );
}
