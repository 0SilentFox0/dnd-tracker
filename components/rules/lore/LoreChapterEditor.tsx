'use client';

import { useTranslations } from 'next-intl';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';

import { LazyRichPageEditor } from '@/components/rich-page/LazyRichPageEditor';
import { Button } from '@/components/ui/button';
import { DraftInput } from '@/components/ui/draft-input';
import { LORE_TITLE_MAX } from '@/lib/constants/campaign/lore';
import type { useRichPageImage } from '@/lib/hooks/world';
import { cn } from '@/lib/utils';
import type { LoreChapter } from '@/types/campaign/lore';
import type { RichDoc } from '@/types/campaign/scenario';

export function LoreChapterEditor({
    campaignId,
    image,
    chapter,
    title,
    position,
    actions,
}: {
    campaignId: string;
    image: ReturnType<typeof useRichPageImage>;
    chapter: LoreChapter;
    /** The shown one: `chapter.title` is empty on a template chapter nobody renamed */
    title: string;
    position: { first: boolean; last: boolean };
    actions: {
        rename: (title: string) => void;
        write: (doc: RichDoc) => void;
        move: (by: -1 | 1) => void;
        remove: () => void;
    };
}) {
    const t = useTranslations('ruleBook.lore');

    const { template } = chapter;

    return (
        <div className="min-w-0 space-y-3">
            <div className="flex items-center gap-1">
                <DraftInput
                    aria-label={t('editor.title')}
                    // a ready title nobody renamed stays '' and is shown as text
                    className={cn(
                        'min-w-0 flex-1',
                        template && 'placeholder:text-hud-ink'
                    )}
                    maxLength={LORE_TITLE_MAX}
                    placeholder={title}
                    value={chapter.title}
                    onChange={(text) => {
                        // a chapter of one's own cannot be saved without a title
                        if (template || text.trim()) actions.rename(text);
                    }}
                />
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t('editor.up')}
                    disabled={position.first}
                    onClick={() => actions.move(-1)}
                >
                    <ArrowUp aria-hidden />
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t('editor.down')}
                    disabled={position.last}
                    onClick={() => actions.move(1)}
                >
                    <ArrowDown aria-hidden />
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t('editor.remove')}
                    disabled={image.uploading}
                    onClick={actions.remove}
                >
                    <Trash2 aria-hidden />
                </Button>
            </div>
            {template && (
                <p className="text-sm text-hud-muted">
                    {t(`prompts.${template}`)}
                </p>
            )}
            <div className="lore-editor">
                <LazyRichPageEditor
                    campaignId={campaignId}
                    doc={chapter.doc}
                    image={image}
                    label={title}
                    flush
                    onChange={actions.write}
                />
            </div>
        </div>
    );
}
