'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { type ActionGridModel, actionTiles } from './action-tiles';

import { HudButton } from '@/components/hud';
import { actionIcon, type ActionIconKey } from '@/components/hud/icons/battle';
import { useActionHotkeys } from '@/lib/hooks/battle';
import { useText } from '@/lib/i18n/react/use-text';
import { cn } from '@/lib/utils';
import { orderTiles } from '@/lib/utils/battle/hud-layout';

const Tile = ({
    icon,
    label,
    hotkey,
    used,
    primary,
    notes,
    onClick,
}: {
    icon: ActionIconKey;
    label: ReactNode;
    hotkey?: number;
    used?: boolean;
    primary?: boolean;
    /** price and the reason it is off */
    notes?: string[];
    onClick?: () => void;
}) => {
    const Icon = actionIcon[icon];

    return (
        <HudButton
            type="button"
            data-ux-tile
            disabled={used}
            onClick={onClick}
            className={cn(
                'relative flex h-16 min-w-0 items-center gap-3 border px-3 text-left text-[var(--ink)] disabled:opacity-50',
                primary
                    ? 'border-hud-accent bg-hud-panel-2'
                    : 'border-white/25 bg-black/55'
            )}
        >
            <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-hud-line bg-black/30">
                <Icon className="size-10 text-hud-accent-fg" />
            </span>
            <span className="min-w-0 flex-1">
                <span className="hud-sc block text-lg leading-5 [overflow-wrap:anywhere]">
                    {label}
                </span>
                {notes?.map((note) => (
                    <span
                        key={note}
                        className="block text-xs leading-4 text-hud-soft"
                    >
                        {note}
                    </span>
                ))}
            </span>
            {hotkey !== undefined && (
                <kbd
                    aria-hidden
                    className="absolute top-1 right-1 rounded-sm border border-white/25 px-1.5 text-xs leading-4 text-hud-soft"
                >
                    {hotkey}
                </kbd>
            )}
        </HudButton>
    );
};

interface ActionGridProps extends ActionGridModel {
    hotkeys?: {
        enabled: boolean;
        close(): void;
        /** tile ids in the DM's order; the digits follow it */
        order?: readonly string[];
    };
}

export function ActionGrid({ hotkeys, ...model }: ActionGridProps) {
    const { turn, pending, available } = model;

    const t = useTranslations('battle.actions');

    const text = useText();

    const tiles = orderTiles(actionTiles(model, t), hotkeys?.order);

    const keyed = tiles.filter((tile) => tile.run);

    useActionHotkeys({
        enabled: hotkeys?.enabled ?? false,
        close: hotkeys?.close ?? (() => undefined),
        items: keyed.map((tile) => ({
            key: tile.id,
            run: () => tile.run?.(),
            alt: tile.alt && (() => tile.alt?.()),
            disabled: tile.used,
        })),
    });

    return (
        <>
            <div data-tour="battle.turn-controls" className="pt-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {tiles.map((tile) => {
                        const index = keyed.indexOf(tile);

                        return (
                            <Tile
                                key={tile.id}
                                icon={tile.icon}
                                label={tile.label}
                                hotkey={
                                    index >= 0 && index < 9
                                        ? index + 1
                                        : undefined
                                }
                                used={tile.used}
                                primary={tile.primary}
                                notes={[tile.price, tile.reason].flatMap((l) =>
                                    l ? [text(l)] : []
                                )}
                                onClick={tile.run}
                            />
                        );
                    })}
                </div>
            </div>
            {available.endTurn !== false && turn.phase !== 'countdown' && (
                <HudButton
                    type="button"
                    disabled={pending}
                    onClick={() => void turn.actions.endTurn()}
                    className="hud-sc mt-2 flex h-10 w-full items-center justify-center border border-white/15 text-base tracking-[.08em] text-hud-soft disabled:opacity-50"
                >
                    {t('endTurn')}
                </HudButton>
            )}
        </>
    );
}
