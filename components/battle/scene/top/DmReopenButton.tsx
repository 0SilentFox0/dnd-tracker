'use client';

import { useTranslations } from 'next-intl';

import { useHudPanels } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { HUD_TOP_TILE, HudIconButton } from '@/components/hud';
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

    const panels = useHudPanels();

    // in the grid a panel without a place opens from here like a drawer
    const unplaced = !!panels?.listed.includes('dm');

    const hidden = phone
        ? phoneDrawer.open && !covered
        : !unplaced && !covered && !dmBlock.collapsed;

    if (!isDM || readOnly || (!phone && dmBlock.allHidden)) return null;

    return (
        <HudIconButton
            size="md"
            data-tour={hidden ? undefined : 'battle.dm-open'}
            aria-hidden={hidden || undefined}
            tabIndex={hidden ? -1 : undefined}
            disabled={hidden}
            aria-label={t(phone ? 'strip' : 'reopen')}
            title={t(phone ? 'strip' : 'reopen')}
            onClick={() => {
                if (covered) onReveal?.();

                if (phone) phoneDrawer.setOpen(true);
                else {
                    if (unplaced) panels?.open('dm');

                    if (dmBlock.collapsed) dmBlock.toggle();
                }
            }}
            className={cn(
                HUD_TOP_TILE,
                hidden && 'invisible',
                "max-md:relative max-md:before:absolute max-md:before:-inset-1 max-md:before:content-[''] max-md:pointer-coarse:min-h-10 max-md:pointer-coarse:min-w-10",
                'motion-safe:animate-in motion-safe:duration-200 motion-safe:zoom-in-90 motion-safe:fade-in'
            )}
        >
            <DmIcon className="size-6 max-md:size-5" aria-hidden />
        </HudIconButton>
    );
}
