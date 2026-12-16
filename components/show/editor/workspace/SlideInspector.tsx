'use client';

import { type Dispatch, useState } from 'react';
import { useTranslations } from 'next-intl';

import { AudiencePicker } from '../AudiencePicker';
import { PuzzlePreview } from '../PuzzlePreview';
import { TrackPicker } from '../TrackPicker';

import { OptimizedImage } from '@/components/common/entity/OptimizedImage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Textarea } from '@/components/ui/textarea';
import {
    PUZZLE_MAX_PIECES,
    PUZZLE_MIN_PIECES,
    SLIDE_CAPTION_MAX,
    SLIDE_TEXT_MAX,
    SLIDE_TITLE_MAX,
} from '@/lib/constants/show';
import { randomPuzzleSeed } from '@/lib/utils/puzzle/generate';
import type { DeckDraftAction } from '@/lib/utils/show/deck-draft';
import type { PuzzleCut, Slide } from '@/types/show';

export interface SlideInspectorProps {
    campaignId: string;
    slide: { slide: Slide; index: number } | null;
    actions: { dispatch: Dispatch<DeckDraftAction>; close(): void };
    variant: 'panel' | 'dialog';
    revision?: number;
}

interface Fields {
    title: string;
    caption: string;
    text: string;
    trackId: Slide['trackId'];
    puzzle: Slide['puzzle'];
    audience: Slide['audience'];
}

const CUTS: PuzzleCut[] = ['classic', 'organic', 'straight'];

const isValid = (f: Fields, isText: boolean) =>
    f.audience?.length !== 0 && !(isText && !f.text.trim());

function InspectorForm({
    campaignId,
    slide,
    actions,
    variant,
}: Omit<SlideInspectorProps, 'slide' | 'revision'> & { slide: Slide }) {
    const t = useTranslations('show');

    const tc = useTranslations('common');

    const isText = slide.kind === 'text';

    const live = variant === 'panel';

    const [fields, setFields] = useState<Fields>({
        title: slide.title ?? '',
        caption: slide.caption ?? '',
        text: slide.text ?? '',
        trackId: slide.trackId,
        puzzle: slide.puzzle,
        audience: slide.audience,
    });

    const { title, caption, text, trackId, puzzle, audience } = fields;

    const toPatch = (f: Fields) => ({
        title: f.title.trim(),
        caption: f.caption.trim(),
        text: isText ? f.text.trim() : undefined,
        trackId: f.trackId,
        puzzle: f.puzzle,
        audience: f.audience,
    });

    const patchOf = (change: Partial<Fields>, next: Fields) => {
        const full = toPatch(next);

        return Object.fromEntries(
            Object.entries(full).filter(([k]) => k in change)
        );
    };

    const set = (change: Partial<Fields>) => {
        const next = { ...fields, ...change };

        setFields(next);

        if (live && isValid(next, isText))
            actions.dispatch({
                type: 'update',
                id: slide.id,
                patch: patchOf(change, next),
            });
    };

    const done = () => {
        actions.dispatch({
            type: 'update',
            id: slide.id,
            patch: toPatch(fields),
        });
        actions.close();
    };

    return (
        <div className="flex flex-col gap-3">
            {isText ? (
                <div>
                    <Textarea
                        aria-label={t('slideDialog.text')}
                        placeholder={t('slideDialog.text')}
                        maxLength={SLIDE_TEXT_MAX}
                        rows={live ? 6 : 8}
                        value={text}
                        onChange={(e) => set({ text: e.target.value })}
                    />
                    <p className="mt-1 text-right text-xs text-hud-muted">
                        {text.length}/{SLIDE_TEXT_MAX}
                    </p>
                </div>
            ) : puzzle ? (
                <>
                    {!live && (
                        <PuzzlePreview
                            spec={puzzle}
                            imageUrl={slide.imageUrl ?? ''}
                        />
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                        {CUTS.map((cut) => (
                            <Button
                                key={cut}
                                type="button"
                                size="sm"
                                variant={
                                    puzzle.cut === cut ? 'default' : 'outline'
                                }
                                aria-pressed={puzzle.cut === cut}
                                onClick={() =>
                                    set({ puzzle: { ...puzzle, cut } })
                                }
                            >
                                {t(`slideDialog.cuts.${cut}`)}
                            </Button>
                        ))}
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                                set({
                                    puzzle: {
                                        ...puzzle,
                                        seed: randomPuzzleSeed(),
                                    },
                                })
                            }
                        >
                            {t('slideDialog.shuffle')}
                        </Button>
                    </div>
                    <Label
                        variant="plain"
                        className="flex items-center gap-3 text-sm text-hud-bone"
                    >
                        {t('slideDialog.pieces', { count: puzzle.count })}
                        <Slider
                            aria-label={t('slideDialog.piecesLabel')}
                            min={PUZZLE_MIN_PIECES}
                            max={PUZZLE_MAX_PIECES}
                            value={puzzle.count}
                            onValueChange={(v) =>
                                set({ puzzle: { ...puzzle, count: v } })
                            }
                            className="flex-1"
                        />
                    </Label>
                </>
            ) : (
                !live && (
                    <div className="aspect-video w-full overflow-hidden rounded-sm bg-black">
                        <OptimizedImage
                            src={slide.imageUrl ?? ''}
                            alt=""
                            width={640}
                            height={360}
                            className="size-full object-contain"
                        />
                    </div>
                )
            )}
            <Input
                aria-label={t('slideDialog.title')}
                placeholder={t('slideDialog.title')}
                maxLength={SLIDE_TITLE_MAX}
                value={title}
                onChange={(e) => set({ title: e.target.value })}
            />
            {!isText && (
                <div>
                    <Textarea
                        aria-label={t('slideDialog.caption')}
                        placeholder={t('slideDialog.caption')}
                        maxLength={SLIDE_CAPTION_MAX}
                        value={caption}
                        onChange={(e) => set({ caption: e.target.value })}
                    />
                    <p className="mt-1 text-right text-xs text-hud-muted">
                        {caption.length}/{SLIDE_CAPTION_MAX}
                    </p>
                </div>
            )}
            <TrackPicker
                campaignId={campaignId}
                value={trackId}
                onChange={(v) => set({ trackId: v })}
            />
            {!puzzle && (
                <AudiencePicker
                    campaignId={campaignId}
                    value={audience}
                    onChange={(v) => set({ audience: v })}
                />
            )}
            {!live && (
                <div className="flex gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={actions.close}
                    >
                        {tc('actions.cancel')}
                    </Button>
                    <Button
                        type="button"
                        onClick={done}
                        disabled={!isValid(fields, isText)}
                    >
                        {t('slideDialog.done')}
                    </Button>
                </div>
            )}
        </div>
    );
}

export function SlideInspector({
    slide,
    revision = 0,
    ...rest
}: SlideInspectorProps) {
    const t = useTranslations('show');

    if (!slide)
        return (
            <p className="p-4 text-sm text-hud-muted">
                {t('workspace.inspectorEmpty')}
            </p>
        );

    return (
        <InspectorForm
            key={`${slide.slide.id}:${revision}`}
            slide={slide.slide}
            {...rest}
        />
    );
}
