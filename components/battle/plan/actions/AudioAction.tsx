'use client';

import { useTranslations } from 'next-intl';

import type { ActionFormProps } from './types';

import { HudToggleChip } from '@/components/hud';
import { TrackPicker } from '@/components/show/editor/TrackPicker';

export function AudioAction({
    action,
    campaignId,
    onChange,
}: ActionFormProps<'audio'>) {
    const t = useTranslations('battlePlan.editor');

    return (
        <div className="grid gap-2">
            <HudToggleChip
                active={action.trackId === null}
                onClick={() => onChange({ ...action, trackId: null })}
            >
                {t('audioStop')}
            </HudToggleChip>
            <TrackPicker
                campaignId={campaignId}
                value={action.trackId ?? undefined}
                onChange={(trackId) =>
                    onChange({ ...action, trackId: trackId ?? null })
                }
            />
        </div>
    );
}
