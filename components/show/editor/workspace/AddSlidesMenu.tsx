'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ImagePlus, Link2, Plus, Puzzle, Sparkles, Type } from 'lucide-react';

import { GenerateSlideDialog } from '../GenerateSlideDialog';
import { SlideUrlDialog } from './SlideUrlDialog';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
    MAX_SLIDES_PER_DECK,
    SLIDE_FILE_ACCEPT,
} from '@/lib/constants/media/show';
import {
    type useDeckEditor,
    useGenerateSlide,
    useSlideFilePick,
} from '@/lib/hooks/show';

export function AddSlidesMenu({
    campaignId,
    upload,
    count,
    onTextAdded,
    compact = false,
}: {
    campaignId: string;
    upload: ReturnType<typeof useDeckEditor>['upload'];
    count: number;
    onTextAdded(id: string): void;
    compact?: boolean;
}) {
    const t = useTranslations('show');

    const te = useTranslations('showEditor');

    const { providers } = useGenerateSlide(campaignId);

    const [generating, setGenerating] = useState(false);

    const [linking, setLinking] = useState(false);

    const fileInput = useRef<HTMLInputElement>(null);

    const puzzleInput = useRef<HTMLInputElement>(null);

    const { onImages, onPuzzle } = useSlideFilePick(upload, count);

    const full = count >= MAX_SLIDES_PER_DECK;

    const disabled = full || upload.progress !== null;

    return (
        <div className="space-y-1">
            <Input
                ref={fileInput}
                type="file"
                multiple
                hidden
                accept={SLIDE_FILE_ACCEPT}
                onChange={onImages}
            />
            <Input
                ref={puzzleInput}
                type="file"
                hidden
                accept={SLIDE_FILE_ACCEPT}
                onChange={onPuzzle}
            />
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        type="button"
                        variant="outline"
                        size={compact ? 'icon-lg' : 'default'}
                        disabled={full}
                        aria-label={compact ? te('workspace.add') : undefined}
                        className={compact ? 'shrink-0' : 'w-full'}
                    >
                        <Plus className="size-4" aria-hidden />
                        {!compact && te('workspace.add')}
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                    <DropdownMenuItem
                        disabled={disabled}
                        onSelect={() => fileInput.current?.click()}
                    >
                        <ImagePlus className="mr-2 size-4" />
                        {t('addSlides.images')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        disabled={disabled}
                        title={t('addSlides.puzzleHint')}
                        onSelect={() => puzzleInput.current?.click()}
                    >
                        <Puzzle className="mr-2 size-4" />
                        {t('addSlides.puzzle')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        onSelect={() => onTextAdded(upload.addText())}
                    >
                        <Type className="mr-2 size-4" />
                        {t('addSlides.text')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        disabled={disabled}
                        onSelect={() => setLinking(true)}
                    >
                        <Link2 className="mr-2 size-4" />
                        {te('workspace.byUrl')}
                    </DropdownMenuItem>
                    {providers.length > 0 && (
                        <DropdownMenuItem
                            disabled={disabled}
                            onSelect={() => setGenerating(true)}
                        >
                            <Sparkles className="mr-2 size-4" />
                            {t('addSlides.generate')}
                        </DropdownMenuItem>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
            <SlideUrlDialog
                open={linking}
                onOpenChange={setLinking}
                onAdd={upload.addUrl}
            />
            <GenerateSlideDialog
                campaignId={campaignId}
                open={generating}
                onOpenChange={setGenerating}
                onAdd={upload.addUrl}
            />
            <AddSlidesStatus full={full} progress={upload.progress} />
        </div>
    );
}

function AddSlidesStatus({
    full,
    progress,
}: {
    full: boolean;
    progress: ReturnType<typeof useDeckEditor>['upload']['progress'];
}) {
    const t = useTranslations('show');

    return (
        <>
            {full && (
                <p className="text-xs text-hud-muted">
                    {t('addSlides.max', { max: MAX_SLIDES_PER_DECK })}
                </p>
            )}
            {progress && (
                <p className="text-xs text-hud-muted">
                    {t('addSlides.progress', {
                        done: progress.done,
                        total: progress.total,
                    })}
                </p>
            )}
        </>
    );
}
