'use client';

import type { Dispatch } from 'react';
import { useTranslations } from 'next-intl';
import {
    AlignCenter,
    AlignLeft,
    AlignRight,
    AlignVerticalJustifyCenter,
    AlignVerticalJustifyEnd,
    AlignVerticalJustifyStart,
    Ban,
    Maximize,
    Minimize,
    MoveLeft,
    MoveRight,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';

import { FocusPicker } from './FocusPicker';

import { HudToolbar } from '@/components/hud';
import type { PaletteIcon } from '@/components/hud/icons/battle/palette';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import { SwitchField } from '@/components/ui/switch-field';
import type { DeckDraftAction, SlidePatch } from '@/lib/utils/show/deck-draft';
import { isImageSlide, lookOf } from '@/lib/utils/show/slide-look';
import type {
    Slide,
    SlideCaptionStyle,
    SlideKenBurns,
} from '@/types/media/show';

type Burns = SlideKenBurns | 'off';

const FIT = { contain: Minimize, cover: Maximize } as const;

const BURNS = {
    off: Ban,
    in: ZoomIn,
    out: ZoomOut,
    left: MoveLeft,
    right: MoveRight,
} as const satisfies Record<Burns, PaletteIcon>;

const POS = {
    bottom: AlignVerticalJustifyEnd,
    top: AlignVerticalJustifyStart,
    center: AlignVerticalJustifyCenter,
} as const;

const ALIGN = {
    start: AlignLeft,
    center: AlignCenter,
    end: AlignRight,
} as const;

const SWITCH_LABEL = '[&_[data-slot=label]]:text-sm';

function TileRow<T extends string>({
    label,
    icons,
    value,
    names,
    onPick,
}: {
    label: string;
    icons: Record<T, PaletteIcon>;
    value: T;
    names(v: T): string;
    onPick(v: T): void;
}) {
    return (
        <div className="flex items-center justify-between gap-3">
            <p className="hud-label">{label}</p>
            <HudToolbar
                label={label}
                className="shrink-0 flex-nowrap gap-0.5 bg-[var(--palette-panel)] p-0.5 [--hud-cell:32px]"
            >
                {(Object.keys(icons) as T[]).map((v) => (
                    <HudToolTile
                        key={v}
                        variant="compact"
                        icon={icons[v]}
                        label={{ name: names(v) }}
                        state={{ active: v === value }}
                        onClick={() => onPick(v)}
                    />
                ))}
            </HudToolbar>
        </div>
    );
}

export function SlideLookSection({
    slide,
    dispatch,
}: {
    slide: Slide;
    dispatch: Dispatch<DeckDraftAction>;
}) {
    const te = useTranslations('showEditor');

    if (!isImageSlide(slide) || slide.puzzle) return null;

    const look = lookOf(slide);

    const update = (patch: SlidePatch) =>
        dispatch({ type: 'update', id: slide.id, patch });

    const caption = (change: Partial<typeof look.caption>) => {
        const next = { ...look.caption, ...change };

        const style: SlideCaptionStyle = {
            pos: next.pos === 'bottom' ? undefined : next.pos,
            align: next.align === 'center' ? undefined : next.align,
            scrim: next.scrim ? undefined : false,
        };

        update({ captionStyle: style });
    };

    const id = `look-${slide.id}`;

    return (
        <div className="flex flex-col gap-2.5">
            <TileRow
                label={te('look.fit.label')}
                icons={FIT}
                value={look.fit}
                names={(v) => te(`look.fit.${v}`)}
                onPick={(fit) =>
                    update(
                        fit === 'cover'
                            ? { fit }
                            : { fit: undefined, focus: undefined }
                    )
                }
            />
            {look.fit === 'cover' && (
                <FocusPicker
                    slide={slide}
                    value={look.focus}
                    onChange={(focus) => update({ focus })}
                />
            )}
            <TileRow<Burns>
                label={te('look.kenBurns.label')}
                icons={BURNS}
                value={look.kenBurns ?? 'off'}
                names={(v) => te(`look.kenBurns.${v}`)}
                onPick={(v) =>
                    update({ kenBurns: v === 'off' ? undefined : v })
                }
            />
            <TileRow
                label={te('look.captionPos.label')}
                icons={POS}
                value={look.caption.pos}
                names={(v) => te(`look.captionPos.${v}`)}
                onPick={(pos) => caption({ pos })}
            />
            <TileRow
                label={te('look.captionAlign.label')}
                icons={ALIGN}
                value={look.caption.align}
                names={(v) => te(`look.captionAlign.${v}`)}
                onPick={(align) => caption({ align })}
            />
            <SwitchField
                id={`${id}-scrim`}
                className={SWITCH_LABEL}
                label={te('look.scrim')}
                checked={look.caption.scrim}
                onCheckedChange={(scrim) => caption({ scrim })}
            />
        </div>
    );
}
