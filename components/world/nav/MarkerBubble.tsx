'use client';

import type { KeyboardEvent, ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import {
    BookOpen,
    type LucideIcon,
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

type Actions = MarkerBubbleProps['actions'];

type ActionKey = 'page' | 'more' | 'map' | 'delete';

interface BubbleAction {
    key: ActionKey;
    Icon: LucideIcon;
    label: string;
    tour?: string;
    onClick: () => void;
}

const CARD_ORDER: ActionKey[] = ['more', 'page', 'map', 'delete'];

function useBubbleActions(actions: Actions, deleteLabel?: string) {
    const t = useTranslations('world.bubble');

    const tc = useTranslations('common.actions');

    const tPage = useTranslations('world.location.bubble');

    const all: {
        [K in ActionKey]: Omit<BubbleAction, 'onClick' | 'key'> & {
            onClick?: () => void;
        };
    } = {
        page: {
            Icon: BookOpen,
            label: tPage('openPage'),
            tour: 'world.page',
            onClick: actions.onOpenPage,
        },
        more: {
            Icon: PanelRight,
            label: t('more'),
            tour: 'world.more',
            onClick: actions.onMore,
        },
        map: { Icon: MapIcon, label: t('openMap'), onClick: actions.onOpenMap },
        delete: {
            Icon: Trash2,
            label: deleteLabel ?? tc('delete'),
            onClick: actions.onDelete,
        },
    };

    return (order: ActionKey[]) =>
        order.flatMap((key) => {
            const { onClick, ...rest } = all[key];

            return onClick ? [{ key, ...rest, onClick }] : [];
        });
}

function BubbleBadge({ children }: { children: ReactNode }) {
    return (
        <span className="mb-1 block text-sm leading-5 tracking-wide text-hud-accent-fg">
            {children}
        </span>
    );
}

const escapeHandler = (onClose: () => void) => (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;

    e.preventDefault();
    onClose();
};

const COMPACT_ORDER: ActionKey[] = ['page', 'more', 'map', 'delete'];

function MarkerBubbleCompact({
    marker,
    actions,
    badge,
    deleteLabel,
}: Omit<MarkerBubbleProps, 'children' | 'embedded'>) {
    const t = useTranslations('world.bubble');

    const pick = useBubbleActions(actions, deleteLabel);

    const Icon = (marker.icon && MARKER_ICON[marker.icon]) || MapPin;

    return (
        <div
            role="dialog"
            aria-label={marker.name}
            onKeyDown={escapeHandler(actions.onClose)}
            data-tour="world.bubble"
            className="flex w-fit max-w-[min(24rem,100%)] min-w-52 animate-in items-center gap-1 rounded-lg border border-hud-rule bg-hud-panel p-1.5 text-sm text-hud-ink shadow-lg duration-150 fade-in-0 zoom-in-95 motion-reduce:animate-none"
        >
            <Icon className="ml-1 size-4 shrink-0 text-hud-ink" />
            <div className="min-w-0 flex-1">
                {badge ? <BubbleBadge>{badge}</BubbleBadge> : null}
                <p className="text-base leading-5 font-medium text-balance break-words">
                    {marker.name}
                </p>
            </div>
            {pick(COMPACT_ORDER).map(
                ({ key, Icon: ActionIcon, label, tour, onClick }) => (
                    <HudIconButton
                        key={key}
                        size="sm"
                        tone="muted"
                        className="size-9"
                        data-tour={tour}
                        aria-label={label}
                        title={label}
                        onClick={onClick}
                    >
                        <ActionIcon className="size-4" />
                    </HudIconButton>
                )
            )}
            <HudIconButton
                size="sm"
                tone="muted"
                className="size-9"
                aria-label={t('close')}
                title={t('close')}
                onClick={actions.onClose}
            >
                <X className="size-4" />
            </HudIconButton>
        </div>
    );
}

function MarkerBubbleCard({
    marker,
    actions,
    badge,
    deleteLabel,
    children,
    embedded = false,
}: MarkerBubbleProps) {
    const t = useTranslations('world.bubble');

    const pick = useBubbleActions(actions, deleteLabel);

    const Icon = (marker.icon && MARKER_ICON[marker.icon]) || MapPin;

    const summary = !embedded || !!children || !!marker.description || !!badge;

    const mobileAction = embedded ? 'min-h-11 text-sm' : undefined;

    const embeddedPrimary =
        'min-h-11 border-hud-accent bg-hud-accent text-sm text-hud-accent-ink hover:bg-hud-accent-2';

    return (
        <div
            role={embedded ? undefined : 'dialog'}
            aria-label={embedded ? undefined : marker.name}
            onKeyDown={escapeHandler(actions.onClose)}
            data-tour="world.bubble"
            className={cn(
                'text-sm text-hud-ink',
                !embedded &&
                    'animate-in duration-150 fade-in-0 zoom-in-95 motion-reduce:animate-none',
                embedded
                    ? 'w-full'
                    : 'w-64 max-w-full rounded-lg border border-hud-rule bg-hud-panel p-3 shadow-lg'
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
                                {badge ? (
                                    <BubbleBadge>{badge}</BubbleBadge>
                                ) : null}
                                {marker.description ? (
                                    <p className="mt-1 line-clamp-4 text-sm break-words text-hud-muted">
                                        {marker.description}
                                    </p>
                                ) : null}
                            </div>
                        </>
                    )}
                    {embedded ? null : (
                        <HudIconButton
                            size="md"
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
                {pick(CARD_ORDER).map(
                    ({ key, Icon: ActionIcon, label, tour, onClick }) => (
                        <HudButton
                            key={key}
                            data-tour={tour}
                            className={bubbleButton(
                                key === 'delete',
                                key === 'more' && embedded
                                    ? embeddedPrimary
                                    : mobileAction
                            )}
                            onClick={onClick}
                        >
                            <ActionIcon
                                className="size-4 shrink-0"
                                aria-hidden
                            />
                            <span className="truncate">{label}</span>
                        </HudButton>
                    )
                )}
            </div>
        </div>
    );
}

export function MarkerBubble(props: MarkerBubbleProps) {
    return !props.children && !props.embedded ? (
        <MarkerBubbleCompact {...props} />
    ) : (
        <MarkerBubbleCard {...props} />
    );
}
