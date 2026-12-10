'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Upload } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { FileButton } from '@/components/ui/file-button';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { DICE_IMAGE_OPACITY } from '@/lib/constants/dice-style';
import { AVATAR_SOURCE_TYPES } from '@/lib/constants/profile';
import {
    type DiceStyleDraftActions,
    useDiceImageUpload,
} from '@/lib/hooks/account';
import { toMediaUrl } from '@/lib/utils/common/image-url';
import type { DiceStyle } from '@/types/dice-style';

export function DiceImageField({
    draft,
    actions,
}: {
    draft: DiceStyle;
    actions: DiceStyleDraftActions;
}) {
    const t = useTranslations('diceStyle.image');

    const { upload, pending } = useDiceImageUpload();

    const onFile = async (file: File) => {
        const url = await upload(file);

        if (url) actions.setImage(url);
    };

    return (
        <div className="ds-panel space-y-4 p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-40 flex-1 space-y-1">
                    <h2 className="hud-sc text-2xl text-hud-ink">
                        {t('title')}
                    </h2>
                    <p className="text-sm text-hud-muted">{t('hint')}</p>
                </div>
                <div className="flex items-center gap-3">
                    {draft.imageUrl && (
                        <Image
                            src={toMediaUrl(draft.imageUrl)}
                            unoptimized
                            alt={t('alt')}
                            width={64}
                            height={64}
                            className="size-16 rounded-lg object-cover"
                        />
                    )}
                    <FileButton
                        variant="outline"
                        accept={AVATAR_SOURCE_TYPES.join(',')}
                        inputLabel={t('inputLabel')}
                        disabled={pending}
                        onFile={(file) => void onFile(file)}
                        className="h-auto min-h-16 flex-col gap-1 border-dashed px-5 py-3"
                    >
                        <Upload />
                        {draft.imageUrl ? t('replace') : t('upload')}
                    </FileButton>
                    {draft.imageUrl && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => actions.setImage(null)}
                        >
                            {t('remove')}
                        </Button>
                    )}
                </div>
            </div>
            {draft.imageUrl && (
                <div className="flex items-center gap-3">
                    <Label
                        htmlFor="dice-image-opacity"
                        className="mb-0 text-sm text-hud-muted"
                    >
                        {t('opacity')}
                    </Label>
                    <Slider
                        id="dice-image-opacity"
                        value={draft.imageOpacity}
                        min={DICE_IMAGE_OPACITY.min}
                        max={DICE_IMAGE_OPACITY.max}
                        step={0.05}
                        onValueChange={actions.setImageOpacity}
                        className="w-40"
                    />
                </div>
            )}
        </div>
    );
}
