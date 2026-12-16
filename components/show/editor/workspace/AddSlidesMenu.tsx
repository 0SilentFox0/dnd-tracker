'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
    ImagePlus,
    Link2,
    Plus,
    Puzzle,
    Sparkles,
    Type,
} from 'lucide-react';

import { GenerateSlideDialog } from '../GenerateSlideDialog';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { MAX_SLIDES_PER_DECK, SLIDE_FILE_ACCEPT } from '@/lib/constants/show';
import { useNotify } from '@/lib/hooks/common';
import { type useDeckEditor, useGenerateSlide } from '@/lib/hooks/show';
import { imageUrlSchema } from '@/lib/schemas/show-layers';
import { isHttpsUrl } from '@/lib/utils/common/image-url';
import { takeWithinLimit } from '@/lib/utils/show/deck-files';

export function AddSlidesMenu({
    campaignId,
    upload,
    count,
    onTextAdded,
}: {
    campaignId: string;
    upload: ReturnType<typeof useDeckEditor>['upload'];
    count: number;
    onTextAdded(id: string): void;
}) {
    const t = useTranslations('show');

    const te = useTranslations('showEditor');

    const tc = useTranslations('common');

    const notify = useNotify();

    const { providers } = useGenerateSlide(campaignId);

    const [generating, setGenerating] = useState(false);

    const [linking, setLinking] = useState(false);

    const [url, setUrl] = useState('');

    const fileInput = useRef<HTMLInputElement>(null);

    const puzzleInput = useRef<HTMLInputElement>(null);

    const full = count >= MAX_SLIDES_PER_DECK;

    const disabled = full || upload.progress !== null;

    const urlValid = imageUrlSchema.safeParse(url).success && isHttpsUrl(url);

    const showUrlError = url.trim() !== '' && !urlValid;

    const addUrl = () => {
        if (!urlValid) return;

        upload.addUrl(url);
        setUrl('');
        setLinking(false);
    };

    return (
        <div className="space-y-1">
            <Input
                ref={fileInput}
                type="file"
                multiple
                hidden
                accept={SLIDE_FILE_ACCEPT}
                onChange={(e) => {
                    const picked = [...(e.target.files ?? [])];

                    e.target.value = '';

                    const { files, cut } = takeWithinLimit(
                        picked,
                        count,
                        MAX_SLIDES_PER_DECK
                    );

                    if (cut)
                        void notify(
                            t('addSlides.partial', {
                                added: files.length,
                                picked: picked.length,
                                max: MAX_SLIDES_PER_DECK,
                            })
                        );

                    if (files.length) void upload.addFiles(files);
                }}
            />
            <Input
                ref={puzzleInput}
                type="file"
                hidden
                accept={SLIDE_FILE_ACCEPT}
                onChange={(e) => {
                    const file = e.target.files?.[0];

                    e.target.value = '';

                    if (file)
                        upload
                            .addPuzzle(file)
                            .catch(
                                () =>
                                    void notify(
                                        t('puzzle.addFailed', {
                                            name: file.name,
                                        })
                                    )
                            );
                }}
            />
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        type="button"
                        variant="ghost"
                        disabled={full}
                        className="aspect-video w-full [&]:h-auto flex-col gap-1 rounded-lg border border-dashed border-hud-rule text-hud-muted hover:border-hud-accent hover:text-hud-ink focus-visible:border-hud-accent"
                    >
                        <Plus className="size-5" />
                        {te('workspace.add')}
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
            <ResponsiveDialog
                hud
                open={linking}
                onOpenChange={setLinking}
                title={te('workspace.urlTitle')}
                footer={
                    <Button
                        type="submit"
                        form="add-slide-url-form"
                        disabled={!urlValid}
                    >
                        {tc('actions.add')}
                    </Button>
                }
            >
                <form
                    id="add-slide-url-form"
                    onSubmit={(e) => {
                        e.preventDefault();

                        addUrl();
                    }}
                >
                    <Input
                        aria-label={t('addSlides.urlLabel')}
                        placeholder={t('addSlides.urlLabel')}
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        aria-invalid={showUrlError || undefined}
                    />
                    {showUrlError && (
                        <p role="alert" className="mt-1 text-xs text-hud-muted">
                            {te('workspace.urlInvalid')}
                        </p>
                    )}
                </form>
            </ResponsiveDialog>
            <GenerateSlideDialog
                campaignId={campaignId}
                open={generating}
                onOpenChange={setGenerating}
                onAdd={upload.addUrl}
            />
            {full && (
                <p className="text-xs text-hud-muted">
                    {t('addSlides.max', { max: MAX_SLIDES_PER_DECK })}
                </p>
            )}
            {upload.progress && (
                <p className="text-xs text-hud-muted">
                    {t('addSlides.progress', {
                        done: upload.progress.done,
                        total: upload.progress.total,
                    })}
                </p>
            )}
        </div>
    );
}
