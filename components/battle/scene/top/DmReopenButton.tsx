'use client';

import { useTranslations } from 'next-intl';

import { HUD_GLASS, HudIconButton } from '@/components/hud';
import { actionIcon } from '@/components/hud/icons/battle';
import {
    useBattleScene,
    useDmToolsLayout,
    usePhoneDmDrawer,
} from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';

const DmIcon = actionIcon.railDm;

export function DmReopenButton({ phone = false }: { phone?: boolean }) {
    const t = useTranslations('battleDm.drawer');

    const {
        viewer: { isDM, readOnly },
    } = useBattleScene();

    const layout = useDmToolsLayout();

    const phoneDrawer = usePhoneDmDrawer();

    const drawerOpen = phone ? phoneDrawer.open : layout.drawerOpen;

    const setDrawerOpen = phone ? phoneDrawer.setOpen : layout.setDrawerOpen;

    if (!isDM || readOnly || drawerOpen) return null;

    return (
        <HudIconButton
            size="md"
            data-tour="battle.dm-open"
            aria-label={t(phone ? 'strip' : 'reopen')}
            title={t(phone ? 'strip' : 'reopen')}
            onClick={() => setDrawerOpen(true)}
            className={cn(
                HUD_GLASS,
                'pointer-events-auto flex items-center justify-center rounded-xl focus-visible:ring-2 focus-visible:outline-none',
                "max-md:relative max-md:size-9 max-md:pointer-coarse:min-h-9 max-md:pointer-coarse:min-w-9 max-md:before:absolute max-md:before:-inset-1 max-md:before:content-['']",
                'motion-safe:animate-in motion-safe:duration-200 motion-safe:zoom-in-90 motion-safe:fade-in'
            )}
        >
            <DmIcon className="size-6 max-md:size-5" aria-hidden />
        </HudIconButton>
    );
}
