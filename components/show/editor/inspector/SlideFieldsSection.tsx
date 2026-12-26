'use client';

import { useTranslations } from 'next-intl';

import { PuzzleFields } from './PuzzleFields';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
    SLIDE_CAPTION_MAX,
    SLIDE_TEXT_MAX,
    SLIDE_TITLE_MAX,
} from '@/lib/constants/media/show';
import type { Fields } from '@/lib/utils/show/slide-fields';
import type { Slide } from '@/types/media/show';

export function SlideFieldsSection({
    slide,
    fields,
    set,
    live,
}: {
    slide: Slide;
    fields: Fields;
    set(change: Partial<Fields>): void;
    live: boolean;
}) {
    const t = useTranslations('show');

    const isText = slide.kind === 'text';

    const { title, caption, text, puzzle } = fields;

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
                <PuzzleFields
                    puzzle={puzzle}
                    imageUrl={slide.imageUrl ?? ''}
                    preview={!live}
                    onChange={(next) => set({ puzzle: next })}
                />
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
        </>
    );
}
