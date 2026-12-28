'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { EyeOff, Settings, Sparkles } from 'lucide-react';

import { BattlePlayerViewToggle } from '../BattlePlayerViewToggle';
import { FogViewRows } from './FogViewRows';
import { ViewModeSections } from './ViewModeSections';

import {
    HUD_BRONZE_TILE,
    HUD_FRAME_PANEL,
    HUD_TOP_TILE,
    HudButton,
    HudIconButton,
} from '@/components/hud';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import {
    type BattleViewMode,
    type MobileBattleTab,
    toggleHudAll,
    useBattleSceneData,
    useFxEnabled,
} from '@/lib/hooks/battle';
import { searchWindow } from '@/lib/hooks/help';
import { cn } from '@/lib/utils';
import { helpPath, inCampaignHelp } from '@/lib/utils/help/href';

const LINK =
    'flex min-h-10 w-full items-center rounded-sm px-2 text-base text-hud-text hover:bg-hud-accent/15 hover:text-hud-ink';

interface BattleSettingsButtonProps {
    view?: { mode: BattleViewMode; set: (mode: BattleViewMode) => void };
    tabs?: { value: MobileBattleTab; set: (tab: MobileBattleTab) => void };
    onOpenReserve?: () => void;
}

function SettingsLinks({
    campaignId,
    withInterface,
    withSearch,
}: {
    campaignId: string;
    withInterface: boolean;
    withSearch: boolean;
}) {
    const t = useTranslations('battle.topBar');

    const tInterface = useTranslations('battleInterface');

    const tSearch = useTranslations('common.helpSearch');

    return (
        <nav className="flex flex-col border-t border-hud-rule pt-2">
            <Link href={`/campaigns/${campaignId}`} className={LINK}>
                {t('toCampaign')}
            </Link>
            {withInterface && (
                <Link
                    href={`/campaigns/${campaignId}/dm/interface`}
                    target="_blank"
                    className={LINK}
                >
                    {tInterface('title')}
                </Link>
            )}
            {withSearch && (
                <HudButton onClick={searchWindow.open} className={LINK}>
                    {tSearch('title')}
                </HudButton>
            )}
            <Link
                href={inCampaignHelp(helpPath('player-battle'), campaignId)}
                target="_blank"
                className={LINK}
            >
                {t('help')}
            </Link>
        </nav>
    );
}

export function BattleSettingsButton({
    view,
    tabs,
    onOpenReserve,
}: BattleSettingsButtonProps) {
    const t = useTranslations('battle.topBar');

    const td = useTranslations('battle.drawers');

    const {
        battle,
        roster: { reserve },
        viewer: { isDM, readOnly },
    } = useBattleSceneData();

    const { enabled, motionAllowed, setEnabled } = useFxEnabled();

    const hasMap = !!battle.map;

    return (
        <Popover>
            <PopoverTrigger asChild>
                <HudIconButton
                    size="md"
                    data-tour="battle.settings"
                    aria-label={td('settings')}
                    title={td('settings')}
                    className={cn(
                        HUD_TOP_TILE,
                        "max-md:relative max-md:before:absolute max-md:before:-inset-1 max-md:before:content-[''] max-md:pointer-coarse:min-h-10 max-md:pointer-coarse:min-w-10"
                    )}
                >
                    <Settings className="size-6 max-md:size-5" aria-hidden />
                </HudIconButton>
            </PopoverTrigger>
            <PopoverContent
                align="end"
                className={cn(
                    HUD_FRAME_PANEL,
                    'flex w-[280px] flex-col gap-3 p-[14px]',
                    'motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:zoom-in-95 motion-safe:data-[state=open]:fade-in'
                )}
            >
                <ViewModeSections view={view} tabs={tabs} />
                <FogViewRows />
                <section className="flex items-center gap-2">
                    <HudIconButton
                        size="md"
                        disabled={!motionAllowed}
                        title={motionAllowed ? undefined : t('fxDisabledHint')}
                        onClick={() => setEnabled(!enabled)}
                        aria-label={enabled ? t('fxOn') : t('fxOff')}
                        aria-pressed={enabled}
                        className={cn(
                            HUD_BRONZE_TILE,
                            enabled ? 'text-hud-accent-fg' : 'text-hud-muted'
                        )}
                    >
                        <Sparkles className="size-5" />
                    </HudIconButton>
                </section>
                <BattlePlayerViewToggle
                    showLabel
                    className={cn(
                        HUD_BRONZE_TILE,
                        'h-10 w-full justify-start gap-2 px-3 text-sm whitespace-nowrap'
                    )}
                />
                {view && (
                    <HudButton
                        onClick={toggleHudAll}
                        className={cn(LINK, 'gap-2')}
                    >
                        <EyeOff className="size-4" aria-hidden />
                        {t('hideHud')}
                    </HudButton>
                )}
                {onOpenReserve && hasMap && reserve.length > 0 && (
                    <HudButton
                        data-tour="battle.reserve"
                        onClick={onOpenReserve}
                        className={cn(LINK, 'justify-between')}
                    >
                        {td('reserve')}
                        <span className="hud-num">{reserve.length}</span>
                    </HudButton>
                )}
                <SettingsLinks
                    campaignId={battle.campaignId}
                    withInterface={isDM && !readOnly}
                    withSearch={!!tabs}
                />
            </PopoverContent>
        </Popover>
    );
}
