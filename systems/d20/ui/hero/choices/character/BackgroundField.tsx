'use client';

import { useTranslations } from 'next-intl';

import { HUD_SELECT_TRIGGER_CLASS } from '@/components/hud/form';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { mergeBackground } from '@/systems/d20/rules/backgrounds/selection';
import type { BackgroundData } from '@/systems/d20/types/backgrounds';
import type { ChoicesState } from '@/systems/d20/types/choices';

interface BackgroundFieldProps {
    state: { data: ChoicesState; set: (next: ChoicesState) => void };
    backgrounds: BackgroundData[];
}

export function BackgroundField({
    state: { data, set },
    backgrounds,
}: BackgroundFieldProps) {
    const t = useTranslations('choices');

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
        </>
    );
}
