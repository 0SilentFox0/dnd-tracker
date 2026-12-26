'use client';

import { useTranslations } from 'next-intl';

import { BackgroundPicker } from './BackgroundPicker';

import { HudButton } from '@/components/hud';
import type { ChoiceRefsView } from '@/systems/d20/hooks/hero';
import {
    type backgroundConflict,
    withStepBackground,
} from '@/systems/d20/rules/choices/wizard';
import type { ChoicesState } from '@/systems/d20/types/choices';

/** The background step of the wizard with what the new background would replace */
export function BackgroundStep({
    state: { data, set },
    saved,
    refs,
    create,
    conflict,
}: {
    state: { data: ChoicesState; set: (next: ChoicesState) => void };
    saved: ChoicesState;
    refs: ChoiceRefsView;
    create?: { campaignId: string };
    conflict: ReturnType<typeof backgroundConflict>;
}) {
    const t = useTranslations('choices');

    return (
        <div className="space-y-2">
            <BackgroundPicker
                backgrounds={Object.values(refs.backgroundsById ?? {})}
                feats={refs.featsById}
                create={create}
                value={data.backgroundId ?? null}
                onChange={(id) => set(withStepBackground(saved, data, id))}
            />
            {!data.backgroundId && (
                <p className="text-sm text-hud-muted">
                    {t('wizard.background.pickFirst')}
                </p>
            )}
            {conflict?.kind === 'freeOrigin' && (
                <p role="alert" className="text-sm text-hud-danger">
                    {t('editor.originFirst')}
                    <HudButton
                        type="button"
                        className="ml-2 underline"
                        onClick={() =>
                            set({
                                ...data,
                                feats: data.feats.filter(
                                    (f) => f.source !== 'origin'
                                ),
                            })
                        }
                    >
                        {t('editor.replaceOrigin')}
                    </HudButton>
                </p>
            )}
            {conflict?.kind === 'duplicate' && (
                <p role="alert" className="text-sm text-hud-danger">
                    {t('wizard.background.featDuplicate', {
                        name: conflict.name,
                    })}
                </p>
            )}
            {saved.backgroundId && data.backgroundId !== saved.backgroundId && (
                <p role="alert" className="text-sm text-hud-danger">
                    {t('wizard.background.resetWarning')}
                </p>
            )}
        </div>
    );
}
