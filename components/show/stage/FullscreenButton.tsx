'use client';

import { useSyncExternalStore } from 'react';
import { useTranslations } from 'next-intl';
import { Maximize, Minimize } from 'lucide-react';

import { HudButton } from '@/components/hud';

const subscribe = (onChange: () => void) => {
    document.addEventListener('fullscreenchange', onChange);

    return () => document.removeEventListener('fullscreenchange', onChange);
};

const readSupported = () => document.fullscreenEnabled;

const readActive = () => !!document.fullscreenElement;

const readOnServer = () => false;

export function FullscreenButton({
    target,
    className,
}: {
    target?: () => HTMLElement;
    className?: string;
}) {
    const t = useTranslations('show');

    const supported = useSyncExternalStore(
        subscribe,
        readSupported,
        readOnServer
    );

    const active = useSyncExternalStore(subscribe, readActive, readOnServer);

    if (!supported) return null;

    const toggle = () =>
        void (document.fullscreenElement
            ? document.exitFullscreen()
            : (target?.() ?? document.documentElement).requestFullscreen());

    const Icon = active ? Minimize : Maximize;

    return (
        <HudButton
            type="button"
            onClick={toggle}
            aria-label={active ? t('fullscreen.exit') : t('fullscreen.enter')}
            title={active ? t('fullscreen.exit') : t('fullscreen.enter')}
            className={
                className ??
                'flex size-9 items-center justify-center rounded-lg border border-hud-rule bg-hud-panel text-hud-ink hover:bg-hud-panel-2'
            }
        >
            <Icon className="size-4" />
        </HudButton>
    );
}
