'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { ErrorState } from '@/components/common/states';
import { SlideThumb } from '@/components/show/SlideThumb';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Presence } from '@/components/ui/presence';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { SelectField } from '@/components/ui/select-field';
import { useLastDefined, useNotify } from '@/lib/hooks/common';
import { useCopySlides, useDecks } from '@/lib/hooks/show';
import type { Slide } from '@/types/media/show';

interface CopySource {
    deckId: string;
    slides: Slide[];
    slideId: string;
}

function CopyForm({
    campaignId,
    source,
    open,
    onClose,
    beforeCopy,
}: {
    campaignId: string;
    source: CopySource;
    open: boolean;
    onClose(): void;
    beforeCopy?: () => Promise<boolean>;
}) {
    const t = useTranslations('show');

    const te = useTranslations('showEditor');

    const notify = useNotify();

    const query = useDecks(campaignId);

    const decks = query.data ?? [];

    const { copy, pending } = useCopySlides(campaignId);

    const [target, setTarget] = useState('');

    const [checked, setChecked] = useState<string[]>([source.slideId]);

    const toggle = (id: string, on: boolean) =>
        setChecked((c) => (on ? [...c, id] : c.filter((x) => x !== id)));

    const submit = async () => {
        if (beforeCopy && !(await beforeCopy())) return;

        const slideIds = source.slides
            .map((s) => s.id)
            .filter((id) => checked.includes(id));

        if (await copy(target, { fromDeckId: source.deckId, slideIds })) {
            void notify(te('slideMenu.copied', { count: slideIds.length }));
            onClose();
        }
    };

    return (
        <ResponsiveDialog
            hud
            open={open}
            onOpenChange={(o) => !o && onClose()}
            title={te('copySlides.title')}
            footer={
                <Button
                    type="button"
                    disabled={!target || checked.length === 0 || pending}
                    onClick={() => void submit()}
                >
                    {te('copySlides.submit')}
                </Button>
            }
        >
            <div className="flex flex-col gap-3">
                <SelectField
                    aria-label={te('copySlides.deck')}
                    value={target}
                    onValueChange={setTarget}
                    placeholder={te('copySlides.deck')}
                    options={decks
                        .filter((d) => d.id !== source.deckId)
                        .map((d) => ({
                            value: d.id,
                            label: `${d.title} (${d.slideCount})`,
                        }))}
                />
                {query.isError && (
                    <ErrorState
                        error={query.error}
                        onRetry={() => void query.refetch()}
                    />
                )}
                {query.data?.every((d) => d.id === source.deckId) && (
                    <p className="text-sm text-hud-muted">
                        {te('copySlides.none')}
                    </p>
                )}
                <p className="hud-label">{te('copySlides.slides')}</p>
                <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
                    {source.slides.map((slide, i) => (
                        <li key={slide.id}>
                            <Label
                                variant="plain"
                                className="flex cursor-pointer items-center gap-2 rounded-lg p-1 text-sm text-hud-bone"
                            >
                                <Checkbox
                                    checked={checked.includes(slide.id)}
                                    onCheckedChange={(v) =>
                                        toggle(slide.id, v === true)
                                    }
                                />
                                <SlideThumb
                                    slide={slide}
                                    width={64}
                                    height={36}
                                    className="h-9 w-16 shrink-0 rounded-sm object-cover"
                                />
                                <span className="min-w-0 truncate">
                                    {slide.title ??
                                        t('slide', { index: i + 1 })}
                                </span>
                            </Label>
                        </li>
                    ))}
                </ul>
            </div>
        </ResponsiveDialog>
    );
}

export function CopySlidesDialog({
    campaignId,
    source,
    onClose,
    beforeCopy,
}: {
    campaignId: string;
    source: CopySource | null;
    onClose(): void;
    beforeCopy?: () => Promise<boolean>;
}) {
    const shown = useLastDefined(source);

    return (
        <Presence show={!!source}>
            {(open) =>
                shown && (
                    <CopyForm
                        key={shown.slideId}
                        campaignId={campaignId}
                        source={shown}
                        open={open}
                        onClose={onClose}
                        beforeCopy={beforeCopy}
                    />
                )
            }
        </Presence>
    );
}
