'use client';

import { type ReactNode, useRef } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowLeft, ChevronRight, Menu, PanelRight } from 'lucide-react';

import {
    ActionsMenu,
    type ActionsMenuItem,
} from '@/components/common/entity/ActionsMenu';
import { HudButton } from '@/components/hud';
import { useCssVarHeight } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';

type Props = {
    crumbs: { campaignId: string; title: string; onScenes?: () => void };
    actions?: ReactNode;
    menu: ActionsMenuItem[];
    panel?: { onOpen: () => void };
    pager?: ReactNode;
};

export function ScenarioBar({ crumbs, actions, menu, panel, pager }: Props) {
    const t = useTranslations('scenario.bar');

    const td = useTranslations('scenarioDesk');

    const ref = useRef<HTMLDivElement>(null);

    useCssVarHeight(ref, '--sb-bar-h');

    useCssVarHeight(ref, '--app-header-h', 'header');

    const campaignHref = `/campaigns/${crumbs.campaignId}`;

    return (
        <div ref={ref} className="sb-bar">
            <div className="sb-bar-in" data-tour="scenario.bar">
                {crumbs.onScenes && (
                    <HudButton
                        type="button"
                        className="toggle sb-bar-icon"
                        aria-label={td('scenes.open')}
                        onClick={crumbs.onScenes}
                    >
                        <Menu className="size-4" aria-hidden />
                    </HudButton>
                )}
                <nav className="sb-crumbs" aria-label={td('crumbs.label')}>
                    <Link
                        href={campaignHref}
                        className={cn(
                            'sb-crumb-back',
                            crumbs.onScenes && 'sb-hide-drawer'
                        )}
                        aria-label={td('scenes.back')}
                    >
                        <ArrowLeft className="size-4" aria-hidden />
                    </Link>
                    <Link href={campaignHref} className="sb-crumb sb-hide-sm">
                        {td('crumbs.campaign')}
                    </Link>
                    <ChevronRight className="sb-crumb-sep sb-hide-sm" aria-hidden />
                    <Link
                        href={`${campaignHref}/dm/scenario`}
                        className="sb-crumb sb-hide-sm"
                    >
                        {td('crumbs.scenario')}
                    </Link>
                    <ChevronRight className="sb-crumb-sep sb-hide-sm" aria-hidden />
                    <strong aria-current="page">{crumbs.title}</strong>
                </nav>
                <div className="sb-bar-btns">
                    {pager}
                    {actions}
                    {panel && (
                        <HudButton
                            type="button"
                            className="toggle sb-bar-icon sb-bar-panel"
                            aria-label={td('panel.open')}
                            onClick={panel.onOpen}
                        >
                            <PanelRight className="size-4" aria-hidden />
                        </HudButton>
                    )}
                    {menu.length > 0 && (
                        <ActionsMenu
                            actions={menu}
                            label={t('more')}
                            triggerClassName="toggle sb-bar-more"
                        />
                    )}
                </div>
            </div>
        </div>
    );
}
