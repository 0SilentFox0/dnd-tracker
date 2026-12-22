'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
    Check,
    ChevronDown,
    Loader2,
    Map as MapIcon,
    MessageSquare,
    Monitor,
    Pencil,
    RefreshCw,
} from 'lucide-react';

import { ScenePlayedToggle } from './ScenePlayedToggle';

import { AiProposalBadge } from '@/components/ai/proposals/AiProposalBadge';
import type { ActionsMenuItem } from '@/components/common/entity/ActionsMenu';
import { HudButton } from '@/components/hud';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { WorldMapLink } from '@/components/world/WorldMapLink';
import { useScenarioPageActions } from '@/lib/hooks/scenario';
import type { ScenarioPage } from '@/types/scenario';

type Props = {
    campaignId: string;
    page: ScenarioPage;
    flags: { aiEnabled: boolean; editing: boolean };
    summary: {
        pendingPageId: string | null;
        generate: (pageId: string, force: boolean) => void;
    };
    proposals: { pendingCount: number };
    on: { edit: () => void; openAi: (showPending: boolean) => void };
};

// edit mode leaves through the editor's own "Done" button, which awaits the last save first
export function ScenarioPageActions({
    campaignId,
    page,
    flags,
    summary,
    proposals,
    on,
}: Props) {
    const t = useTranslations('scenario.pageBody');

    return (
        <>
            {!flags.editing && (
                <>
                    <HudButton
                        type="button"
                        className="toggle is-primary"
                        onClick={on.edit}
                    >
                        {t('edit')}
                    </HudButton>
                    {page.kind === 'scene' && (
                        <ScenePlayedToggle
                            campaignId={campaignId}
                            page={page}
                        />
                    )}
                    <Link
                        className="toggle sb-hide-sm"
                        href={`/campaigns/${campaignId}/show`}
                        target="_blank"
                        rel="noopener"
                    >
                        {t('showScreen')}
                    </Link>
                    <WorldMapLink campaignId={campaignId} variant="toggle" />
                </>
            )}
            {flags.aiEnabled && (
                <>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                className="toggle"
                                aria-label="AI"
                            >
                                AI{' '}
                                <ChevronDown
                                    className="ml-1 size-3.5"
                                    aria-hidden
                                />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => on.openAi(false)}>
                                <MessageSquare aria-hidden /> {t('openAi')}
                            </DropdownMenuItem>
                            {page.kind === 'scene' && (
                                <DropdownMenuItem
                                    disabled={summary.pendingPageId === page.id}
                                    onSelect={() =>
                                        summary.generate(page.id, true)
                                    }
                                >
                                    {summary.pendingPageId === page.id ? (
                                        <Loader2
                                            className="animate-spin"
                                            aria-hidden
                                        />
                                    ) : (
                                        <RefreshCw aria-hidden />
                                    )}
                                    {t('refreshSummary')}
                                </DropdownMenuItem>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <AiProposalBadge
                        count={proposals.pendingCount}
                        onClick={() => on.openAi(true)}
                    />
                </>
            )}
        </>
    );
}

// the bar is one 48px row on phones, so the inline actions fold into the more menu
export function useCompactActionItems({
    campaignId,
    page,
    flags,
    on,
}: Pick<Props, 'campaignId' | 'page' | 'flags' | 'on'>): ActionsMenuItem[] {
    const t = useTranslations('scenario.pageBody');

    const tw = useTranslations('world');

    const actions = useScenarioPageActions(campaignId);

    const played = page.status === 'played';

    return [
        ...(flags.editing
            ? []
            : [
                  { label: t('edit'), icon: Pencil, onSelect: on.edit },
                  ...(page.kind === 'scene'
                      ? [
                            {
                                label: played
                                    ? t('scenePlayed')
                                    : t('markScenePlayed'),
                                icon: Check,
                                disabled: actions.isPending,
                                onSelect: () =>
                                    void actions
                                        .updateMeta(page.id, {
                                            status: played ? 'ready' : 'played',
                                        })
                                        .catch(() => {}),
                            },
                        ]
                      : []),
                  {
                      label: t('showScreen'),
                      icon: Monitor,
                      onSelect: () =>
                          window.open(
                              `/campaigns/${campaignId}/show`,
                              '_blank',
                              'noopener'
                          ),
                  },
                  {
                      label: tw('mapLink'),
                      icon: MapIcon,
                      href: `/campaigns/${campaignId}/dm/world`,
                  },
              ]),
        ...(flags.aiEnabled
            ? [
                  {
                      label: t('openAi'),
                      icon: MessageSquare,
                      onSelect: () => on.openAi(false),
                  },
              ]
            : []),
    ];
}
