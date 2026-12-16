'use client';

import type { Dispatch, ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Ban, MoveLeft, MoveRight, ZoomIn, ZoomOut } from 'lucide-react';

import { FocusPicker } from './FocusPicker';

import { HudSegmented } from '@/components/hud';
import { SwitchField } from '@/components/ui/switch-field';
import type { DeckDraftAction, SlidePatch } from '@/lib/utils/show/deck-draft';
import { isImageSlide, lookOf } from '@/lib/utils/show/slide-look';
import type { Slide, SlideCaptionStyle, SlideKenBurns } from '@/types/show';

type Burns = SlideKenBurns | 'off';

const BURNS: { value: Burns; icon: typeof Ban }[] = [
    { value: 'off', icon: Ban },
    { value: 'in', icon: ZoomIn },
    { value: 'out', icon: ZoomOut },
    { value: 'left', icon: MoveLeft },
    { value: 'right', icon: MoveRight },
];

const iconLabel = (Icon: typeof Ban, label: string): ReactNode => (
    <>
        <Icon className="size-3.5" aria-hidden />
        <span className="sr-only">{label}</span>
    </>
);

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
        <section className="flex flex-col gap-3">
            <h3 className="hud-label">{te('look.title')}</h3>
            <HudSegmented
                id={`${id}-fit`}
                label={te('look.fit.label')}
                value={look.fit}
                options={[
                    { value: 'contain', label: te('look.fit.contain') },
                    { value: 'cover', label: te('look.fit.cover') },
                ]}
                onValueChange={(fit) =>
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
            <HudSegmented<Burns>
                id={`${id}-burns`}
                label={te('look.kenBurns.label')}
                value={look.kenBurns ?? 'off'}
                options={BURNS.map((b) => ({
                    value: b.value,
                    label: iconLabel(b.icon, te(`look.kenBurns.${b.value}`)),
                }))}
                onValueChange={(v) =>
                    update({ kenBurns: v === 'off' ? undefined : v })
                }
            />
            <HudSegmented
                id={`${id}-pos`}
                label={te('look.captionPos.label')}
                value={look.caption.pos}
                options={(['bottom', 'top', 'center'] as const).map((v) => ({
                    value: v,
                    label: te(`look.captionPos.${v}`),
                }))}
                onValueChange={(pos) => caption({ pos })}
            />
            <HudSegmented
                id={`${id}-align`}
                label={te('look.captionAlign.label')}
                value={look.caption.align}
                options={(['start', 'center', 'end'] as const).map((v) => ({
                    value: v,
                    label: te(`look.captionAlign.${v}`),
                }))}
                onValueChange={(align) => caption({ align })}
            />
            <SwitchField
                id={`${id}-scrim`}
                label={te('look.scrim')}
                checked={look.caption.scrim}
                onCheckedChange={(scrim) => caption({ scrim })}
            />
        </section>
    );
}
