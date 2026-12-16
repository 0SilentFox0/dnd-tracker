'use client';

import { useTranslations } from 'next-intl';

import { AudiencePicker } from '../AudiencePicker';
import { PuzzlePreview } from '../PuzzlePreview';
import type { Fields } from './slide-fields';

import { OptimizedImage } from '@/components/common/entity/OptimizedImage';
import { TrackPicker } from '@/components/music/TrackPicker';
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
import type { PuzzleCut, Slide } from '@/types/show';

const CUTS: PuzzleCut[] = ['classic', 'organic', 'straight'];

export function SlideFieldsSection({
    campaignId,
    slide,
    fields,
    set,
    live,
}: {
    campaignId: string;
    slide: Slide;
    fields: Fields;
    set(change: Partial<Fields>): void;
    live: boolean;
}) {
    const t = useTranslations('show');

    const isText = slide.kind === 'text';

    const { title, caption, text, trackId, puzzle, audience } = fields;

    return (
        <>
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
                    <div className="aspect-video w-full overflow-hidden rounded-sm bg-[var(--palette-art-shadow)]">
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
                listClassName="max-h-40"
                onChange={(v) => set({ trackId: v })}
            />
            {!puzzle && (
                <AudiencePicker
                    campaignId={campaignId}
                    value={audience}
                    onChange={(v) => set({ audience: v })}
                />
            )}
        </>
    );
}
