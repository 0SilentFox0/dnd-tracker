'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import {
    BookOpen,
    Map as MapIcon,
    MapPin,
    PanelRight,
    Trash2,
    X,
} from 'lucide-react';

import { HudButton, HudIconButton } from '@/components/hud';
import { MARKER_ICON } from '@/components/world/marker-icons';
import {
    BUBBLE_ACTIONS,
    bubbleButton,
} from '@/components/world/nav/bubble-button';
import { cn } from '@/lib/utils';
import type { WorldMarker } from '@/types/world';

interface MarkerBubbleProps {
    marker: Pick<
        WorldMarker,
        'name' | 'description' | 'icon' | 'kind' | 'childMapId'
    >;
    actions: {
        onMore?(): void;
        onOpenPage?(): void;
        onOpenMap?(): void;
        onDelete?(): void;
        onClose(): void;
    };
    /** Small restrained chip, e.g. "DM only". */
    badge?: string;
    deleteLabel?: string;
    children?: ReactNode;
    embedded?: boolean;
}

function BubbleBadge({ children }: { children: ReactNode }) {
    return (
        <span className="mb-1 block text-xs leading-4 tracking-wide text-hud-accent-fg">
            {children}
        </span>
    );
}

export function MarkerBubble({
    marker,
    actions,
    badge,
    deleteLabel,
    children,
    embedded = false,
}: MarkerBubbleProps) {
    const t = useTranslations('world.bubble');

    const tc = useTranslations('common.actions');

    const delLabel = deleteLabel ?? tc('delete');

    const tPage = useTranslations('world.location.bubble');

    const Icon = (marker.icon && MARKER_ICON[marker.icon]) || MapPin;

    if (!children && !embedded)
        return (
            <div
                role="dialog"
                aria-label={marker.name}
                onKeyDown={(e) => {
                    if (e.key !== 'Escape') return;

                    e.preventDefault();
                    actions.onClose();
                }}
                data-tour="world.bubble"
                className="animate-in fade-in-0 zoom-in-95 duration-150 motion-reduce:animate-none flex w-fit max-w-[min(20rem,100%)] min-w-52 items-center gap-1 rounded-lg border border-hud-rule bg-black/90 p-1.5 text-sm text-hud-ink shadow-lg"
            >
                <Icon className="ml-1 size-4 shrink-0 text-hud-ink" />
                <div className="min-w-0 flex-1">
                    {badge ? <BubbleBadge>{badge}</BubbleBadge> : null}
                    <p
                    className="text-balance break-words font-medium"
                >
                    {marker.name}
                </p>
                </div>
                {actions.onOpenPage ? (
                    <HudIconButton
                        size="sm"
                        tone="muted"
                        data-tour="world.page"
                        aria-label={tPage('openPage')}
                        title={tPage('openPage')}
                        onClick={actions.onOpenPage}
                    >
                        <BookOpen className="size-4" />
                    </HudIconButton>
                ) : null}
                {actions.onMore ? (
                    <HudIconButton
                        size="sm"
                        tone="muted"
                        data-tour="world.more"
                        aria-label={t('more')}
                        title={t('more')}
                        onClick={actions.onMore}
                    >
                        <PanelRight className="size-4" />
                    </HudIconButton>
                ) : null}
                {actions.onOpenMap ? (
                    <HudIconButton
                        size="sm"
                        tone="muted"
                        aria-label={t('openMap')}
                        title={t('openMap')}
                        onClick={actions.onOpenMap}
                    >
                        <MapIcon className="size-4" />
                    </HudIconButton>
                ) : null}
                {actions.onDelete ? (
                    <HudIconButton
                        size="sm"
                        tone="muted"
                        aria-label={delLabel}
                        title={delLabel}
                        onClick={actions.onDelete}
                    >
                        <Trash2 className="size-4" />
                    </HudIconButton>
                ) : null}
                <HudIconButton
                    size="sm"
                    tone="muted"
                    aria-label={t('close')}
                    title={t('close')}
                    onClick={actions.onClose}
                >
                    <X className="size-4" />
                </HudIconButton>
            </div>
        );

    const summary =
        !embedded || !!children || !!marker.description || !!badge;

    const mobileAction = embedded ? 'min-h-11 text-sm' : undefined;

    return (
        <div
            role={embedded ? undefined : 'dialog'}
            aria-label={embedded ? undefined : marker.name}
            onKeyDown={(e) => {
                if (e.key !== 'Escape') return;

                e.preventDefault();
                actions.onClose();
            }}
            data-tour="world.bubble"
            className={cn(
                'text-sm text-hud-ink',
                !embedded && 'animate-in fade-in-0 zoom-in-95 duration-150 motion-reduce:animate-none',
                embedded
                    ? 'w-full'
                    : 'w-64 max-w-full rounded-lg border border-hud-rule bg-black/90 p-3 shadow-lg'
            )}
        >
            {summary && (
                <div className="flex items-start gap-2">
                    {children ?? (
                        <>
                            <Icon className="mt-0.5 size-4 shrink-0 text-hud-ink" />
                            <div className="min-w-0 flex-1">
                                {embedded ? null : (
                                    <p className="font-medium break-words">
                                        {marker.name}
                                    </p>
                                )}
                                {badge ? <BubbleBadge>{badge}</BubbleBadge> : null}
                                {marker.description ? (
                                    <p className="mt-1 line-clamp-4 text-xs break-words text-hud-muted">
                                        {marker.description}
                                    </p>
                                ) : null}
                            </div>
                        </>
                    )}
                    {embedded ? null : (
                        <HudIconButton
                            size="sm"
                            tone="muted"
                            aria-label={t('close')}
                            className="-mt-1 -mr-1 shrink-0"
                            onClick={actions.onClose}
                        >
                            <X className="size-4" />
                        </HudIconButton>
                    )}
                </div>
            )}
            <div
                className={cn(
                    summary && 'mt-2',
                    embedded
                        ? actions.onOpenMap || actions.onOpenPage
                            ? 'grid grid-cols-2 gap-2'
                            : 'grid'
                        : BUBBLE_ACTIONS
                )}
            >
                {actions.onMore ? (
                    <HudButton
                        data-tour="world.more"
                        className={bubbleButton(
                            false,
                            embedded
                                ? 'min-h-11 border-hud-accent bg-hud-accent text-sm text-hud-accent-ink hover:bg-hud-accent-2'
                                : undefined
                        )}
                        onClick={actions.onMore}
                    >
                        <PanelRight className="size-3.5 shrink-0" aria-hidden />
                        <span className="truncate">{t('more')}</span>
                    </HudButton>
                ) : null}
                {actions.onOpenPage ? (
                    <HudButton
                        data-tour="world.page"
                        className={bubbleButton(false, mobileAction)}
                        onClick={actions.onOpenPage}
                    >
                        <BookOpen className="size-3.5 shrink-0" aria-hidden />
                        <span className="truncate">{tPage('openPage')}</span>
                    </HudButton>
                ) : null}
                {actions.onOpenMap ? (
                    <HudButton
                        className={bubbleButton(false, mobileAction)}
                        onClick={actions.onOpenMap}
                    >
                        <MapIcon className="size-3.5 shrink-0" aria-hidden />
                        <span className="truncate">{t('openMap')}</span>
                    </HudButton>
                ) : null}
                {actions.onDelete ? (
                    <HudButton
                        className={bubbleButton(true, mobileAction)}
                        onClick={actions.onDelete}
                    >
                        <Trash2 className="size-3.5 shrink-0" aria-hidden />
                        <span className="truncate">{delLabel}</span>
                    </HudButton>
                ) : null}
            </div>
        </div>
    );
}
