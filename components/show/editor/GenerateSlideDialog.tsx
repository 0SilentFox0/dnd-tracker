'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';

import { GenerateOptions } from './GenerateOptions';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AI_IMAGE_PROMPT_MAX } from '@/lib/constants/platform/ai';
import { useSlideGeneration } from '@/lib/hooks/show';

const FORM_ID = 'generate-slide-form';

export function GenerateSlideDialog({
    campaignId,
    open,
    onOpenChange,
    onAdd,
}: {
    campaignId: string;
    open: boolean;
    onOpenChange(open: boolean): void;
    onAdd(url: string): void;
}) {
    const t = useTranslations('show');

    const tc = useTranslations('common');

    const { form, result, pending, error, canRun, run, add, close } =
        useSlideGeneration(campaignId, { onOpenChange, onAdd });

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange: close,
                title: t('generate.title'),
            }}
            submit={{
                label: result
                    ? t('generate.addSlide')
                    : t('addSlides.generate'),
                canSubmit: result ? true : canRun,
                pending: result ? false : pending,
            }}
            form={{ id: FORM_ID, className: 'flex flex-col gap-3' }}
            onSubmit={result ? add : run}
            slots={{
                footer: (
                    <>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => close(false)}
                        >
                            {tc('actions.cancel')}
                        </Button>
                        {result && (
                            <Button
                                type="button"
                                variant="outline"
                                disabled={pending}
                                onClick={() => void run()}
                            >
                                {t('generate.again')}
                            </Button>
                        )}
                    </>
                ),
            }}
        >
            <Textarea
                aria-label={t('generate.prompt')}
                placeholder={t('generate.prompt')}
                rows={4}
                maxLength={AI_IMAGE_PROMPT_MAX}
                value={form.prompt}
                disabled={pending}
                onChange={(e) => form.setPrompt(e.target.value)}
            />
            <Label variant="plain" className="flex items-center gap-2 text-sm">
                <Checkbox
                    checked={form.style}
                    disabled={pending}
                    onCheckedChange={(v) => form.setStyle(v === true)}
                />
                {t('generate.campaignStyle')}
            </Label>
            <GenerateOptions form={form} disabled={pending} />
            {pending && (
                <p className="text-sm text-hud-muted">
                    {t('generate.pending')}
                </p>
            )}
            {error && !pending && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
            {result && !pending && (
                <Image
                    src={result}
                    alt={t('generate.resultAlt')}
                    width={0}
                    height={0}
                    sizes="100vw"
                    unoptimized
                    className="h-auto max-h-80 w-full rounded-lg object-contain"
                />
            )}
        </FormDialog>
    );
}
