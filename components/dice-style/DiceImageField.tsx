'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Upload } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { FileButton } from '@/components/ui/file-button';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { DICE_IMAGE_OPACITY } from '@/lib/constants/media/dice-style';
import { AVATAR_SOURCE_TYPES } from '@/lib/constants/platform/profile';
import {
    type DiceStyleDraftActions,
    useDiceImageUpload,
} from '@/lib/hooks/account';
import { toMediaUrl } from '@/lib/utils/common/image-url';
import type { DiceStyle } from '@/types/media/dice-style';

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
        <div className="hud-frame space-y-4 rounded-lg bg-hud-panel-2/40 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-40 flex-1 space-y-1">
                    <h2 className="hud-sc text-2xl text-hud-ink">
                        {t('title')}
                    </h2>
                    <p className="text-base text-hud-muted">{t('hint')}</p>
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
                        className="size-28 flex-col gap-1 rounded-lg border-2 border-dashed border-hud-accent-2 bg-transparent text-base text-hud-accent-fg [&_svg]:size-6"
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
