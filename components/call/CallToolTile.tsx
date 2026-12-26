'use client';

import { useTranslations } from 'next-intl';
import { Phone } from 'lucide-react';

import { CallControlButtons } from './CallControlButtons';
import { CallModePicker } from './CallModePicker';

import { HudToolTile } from '@/components/hud';
import { Button } from '@/components/ui/button';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { CALL_MUTE_KEY } from '@/lib/constants/media/call';
import {
    useCall,
    useCallEntryPoint,
    useCallPresence,
    useCallSheet,
} from '@/lib/hooks/call';
import { useIsMobile } from '@/lib/hooks/common';
import type { CallDockVariant } from '@/types/media/call';

export function CallToolTile({
    variant,
    look = 'tile',
}: {
    variant: CallDockVariant;
    look?: 'tile' | 'button';
}) {
    const t = useTranslations('call');

    const { status, availability, join } = useCall();

    const { participants, speaking } = useCallPresence();

    const isPhone = useIsMobile();

    const [, setSheet] = useCallSheet();

    // the battle and page buttons replace the floating join pill, which would cover the turn controls
    useCallEntryPoint(
        (look === 'button' || variant === 'battle') && !!availability?.voice
    );

    if (!availability?.voice) return null;

    const connected = status === 'connected' || status === 'reconnecting';

    const onClick = () => {
        if (!connected) join();
        else if (isPhone) setSheet(true);
    };

    const disabled = status === 'connecting';

    const tile =
        look === 'button' ? (
            <Button
                variant="outline"
                disabled={disabled}
                aria-pressed={connected && speaking}
                onClick={onClick}
            >
                <Phone className="size-4" aria-hidden />
                {t('tile.label')}
                {connected && (
                    <span className="rounded-sm bg-hud-accent px-1.5 text-xs font-bold text-hud-accent-ink">
                        {participants}
                    </span>
                )}
            </Button>
        ) : (
            <HudToolTile
                variant="compact"
                label={{
                    name: t('tile.label'),
                    hint: t('tile.hint'),
                    hotkey: connected
                        ? CALL_MUTE_KEY.replace('Key', '')
                        : undefined,
                }}
                icon={Phone}
                badge={connected ? participants : undefined}
                state={{ active: connected && speaking, disabled }}
                onClick={onClick}
            />
        );

    if (!connected || isPhone) return tile;

    return (
        <Popover>
            <PopoverTrigger asChild>{tile}</PopoverTrigger>
            <PopoverContent className="hud-surface flex w-72 flex-col gap-3">
                <CallModePicker variant={variant} />
                <CallControlButtons />
            </PopoverContent>
        </Popover>
    );
}
