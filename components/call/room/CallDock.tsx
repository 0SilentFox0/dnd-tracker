'use client';

import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import { Phone } from 'lucide-react';

import { CallControlButtons } from '../CallControlButtons';
import { CallDockFrame } from '../CallDockFrame';
import { CallMenu } from './CallMenu';
import { CallTiles } from './CallTiles';

import { HudButton } from '@/components/hud';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import {
    useCall,
    useCallDockMode,
    useCallDockTarget,
    useCallPresence,
    useCallSheet,
} from '@/lib/hooks/call';
import { useCallTiles } from '@/lib/hooks/call/room';
import { useIsMobile } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import type { CallDockMode, CallDockVariant } from '@/types/call';

function CallPill({ onClick }: { onClick?: () => void }) {
    const t = useTranslations('call');

    const { status } = useCall();

    const { participants, speaking } = useCallPresence();

    return (
        <HudButton
            onClick={onClick}
            disabled={!onClick}
            className={cn(
                'hud-surface inline-flex h-9 items-center gap-2 rounded-full px-3 text-sm text-hud-ink shadow-[inset_0_0_0_1px_var(--color-hud-line)]',
                speaking && 'shadow-[inset_0_0_0_2px_rgba(255,255,255,.7)]'
            )}
        >
            <Phone className="size-4" aria-hidden />
            {status === 'reconnecting'
                ? t('reconnecting')
                : t('participants', { count: participants })}
        </HudButton>
    );
}

function DockBody({
    variant,
    mode,
}: {
    variant: CallDockVariant;
    mode: CallDockMode;
}) {
    const tiles = useCallTiles();

    return (
        <div
            className={cn(
                'flex flex-col gap-2',
                variant === 'battle' ? 'items-start' : 'items-end'
            )}
        >
            <CallTiles
                mode={mode}
                tiles={tiles}
                compact={variant === 'battle' || variant === 'showStage'}
                columns={variant === 'showConsole'}
                stacked={variant === 'battle'}
                max={variant === 'battle' ? 4 : undefined}
            />
            <div className="hud-surface flex items-center gap-2 rounded-full p-1 pl-3 shadow-[inset_0_0_0_1px_var(--color-hud-line)]">
                <CallPill />
                <CallControlButtons />
                <CallMenu variant={variant} />
            </div>
        </div>
    );
}

function PhoneSheet() {
    const t = useTranslations('call');

    const [open, setOpen] = useCallSheet();

    const tiles = useCallTiles();

    return (
        <ResponsiveDialog
            open={open}
            onOpenChange={setOpen}
            title={t('sheet.title')}
            hud
        >
            {open && (
                <div className="flex flex-col gap-3">
                    <CallTiles mode="strip" tiles={tiles} columns />
                    <div className="flex justify-center">
                        <CallControlButtons />
                    </div>
                </div>
            )}
        </ResponsiveDialog>
    );
}

export function CallDock() {
    const target = useCallDockTarget();

    const isPhone = useIsMobile();

    const variant = target?.variant ?? 'page';

    const [mode] = useCallDockMode(variant);

    const [, setSheet] = useCallSheet();

    if (isPhone)
        return (
            <>
                {variant !== 'none' && (
                    <CallDockFrame>
                        <CallPill onClick={() => setSheet(true)} />
                    </CallDockFrame>
                )}
                <PhoneSheet />
            </>
        );

    if (variant === 'none') return null;

    const body = <DockBody variant={variant} mode={mode} />;

    return target?.el ? (
        createPortal(body, target.el)
    ) : (
        <CallDockFrame>{body}</CallDockFrame>
    );
}
