'use client';

import { useTranslations } from 'next-intl';

import { HUD_GLASS, HudIconButton } from '@/components/hud';
import { actionIcon } from '@/components/hud/icons/battle';
import {
    useBattleSceneData,
    useHudBlock,
    usePhoneDmDrawer,
} from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';

const DmIcon = actionIcon.railDm;

export function DmReopenButton({
    phone = false,
    covered = false,
    onReveal,
}: {
    phone?: boolean;
    covered?: boolean;
    onReveal?: () => void;
}) {
    const t = useTranslations('battleDm.drawer');

    const {
        viewer: { isDM, readOnly },
    } = useBattleSceneData();

    const phoneDrawer = usePhoneDmDrawer();

    const dmBlock = useHudBlock('dm');

    // on desktop the panel never closes: it folds to its tab strip, so only a covering sheet hides it
    const hidden = phone ? phoneDrawer.open && !covered : !covered;

    if (!isDM || readOnly || (!phone && dmBlock.allHidden) || hidden) return null;

    return (
        <HudIconButton
            size="md"
            data-tour="battle.dm-open"
            aria-label={t(phone ? 'strip' : 'reopen')}
            title={t(phone ? 'strip' : 'reopen')}
            onClick={() => {
                if (covered) onReveal?.();

                if (phone) phoneDrawer.setOpen(true);
                else if (dmBlock.collapsed) dmBlock.toggle();
            }}
            className={cn(
                HUD_GLASS,
                'pointer-events-auto flex items-center justify-center rounded-xl focus-visible:ring-2 focus-visible:outline-none',
                "max-md:relative max-md:before:absolute max-md:before:-inset-1 max-md:before:content-[''] max-md:pointer-coarse:min-h-10 max-md:pointer-coarse:min-w-10",
                'motion-safe:animate-in motion-safe:duration-200 motion-safe:zoom-in-90 motion-safe:fade-in'
            )}
        >
            <DmIcon className="size-6 max-md:size-5" aria-hidden />
        </HudIconButton>
    );
}
