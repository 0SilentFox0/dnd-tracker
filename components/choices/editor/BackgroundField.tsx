'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { CustomBackgroundDialog } from '../picker/CustomBackgroundDialog';

import { HUD_SELECT_TRIGGER_CLASS } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { mergeBackground } from '@/lib/utils/backgrounds/selection';
import type { BackgroundData } from '@/types/backgrounds';
import type { ChoicesState } from '@/types/choices';

interface BackgroundFieldProps {
    state: { data: ChoicesState; set: (next: ChoicesState) => void };
    backgrounds: BackgroundData[];
    create?: { campaignId: string; onCreated: (b: BackgroundData) => void };
}

export function BackgroundField({
    state: { data, set },
    backgrounds,
    create,
}: BackgroundFieldProps) {
    const t = useTranslations('choices');

    const [creating, setCreating] = useState(false);

    return (
        <>
            <Label variant="plain" className="block space-y-2">
                {t('editor.background')}
                <SelectField
                    aria-label={t('editor.background')}
                    triggerClassName={`${HUD_SELECT_TRIGGER_CLASS} w-full`}
                    value={data.backgroundId ?? ''}
                    onValueChange={(backgroundId) =>
                        set({
                            ...data,
                            ...mergeBackground(data, {
                                backgroundId: backgroundId || null,
                            }),
                        })
                    }
                    allowNone
                    noneLabel={t('editor.noBackground')}
                    options={backgrounds.map((b) => ({
                        value: b.id,
                        label: b.name,
                    }))}
                />
            </Label>
            <p className="text-xs text-hud-muted">
                {t('editor.backgroundHint')}
            </p>
            {create && (
                <>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setCreating(true)}
                    >
                        {t('wizard.background.custom.button')}
                    </Button>
                    <CustomBackgroundDialog
                        open={creating}
                        onOpenChange={setCreating}
                        campaignId={create.campaignId}
                        onCreated={create.onCreated}
                    />
                </>
            )}
        </>
    );
}
