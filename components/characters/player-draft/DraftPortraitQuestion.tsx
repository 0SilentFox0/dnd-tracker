'use client';

import { useTranslations } from 'next-intl';

import { ImageUpload } from '@/components/common/fields/ImageUpload';
import { Button } from '@/components/ui/button';
import type { PlayerQuizView } from '@/lib/hooks/characters';

type Draft = PlayerQuizView['draft'];

export function DraftPortraitQuestion({
    draft,
}: {
    draft: Pick<Draft, 'form' | 'generate' | 'ai' | 'reveal'>;
}) {
    const t = useTranslations('characters.draft');

    const { form, generate, ai, reveal } = draft;

    const { values, set } = form;

    const busy = reveal.rolling;

    return (
        <div className="flex flex-col gap-2">
            <ImageUpload
                label={t('avatar')}
                value={values.avatar ?? ''}
                onChange={(v) => set('avatar', v)}
                fallbackText={values.name}
                maxSide={1200}
            />
            <div className="flex flex-wrap gap-2">
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy || !generate.canPortrait}
                    onClick={generate.portrait}
                >
                    {t('otherPortrait')}
                </Button>
                {ai.avatar.available && (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={
                            busy ||
                            ai.avatar.isPending ||
                            !values.name ||
                            !values.race
                        }
                        onClick={ai.avatar.run}
                    >
                        {ai.avatar.isPending
                            ? t('aiAvatarPending')
                            : t('aiAvatar')}
                    </Button>
                )}
            </div>
        </div>
    );
}
