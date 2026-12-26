'use client';

import { useTranslations } from 'next-intl';

import { HudSegmented } from '@/components/hud/HudSegmented';
import { useCallDockMode } from '@/lib/hooks/call';
import type { CallDockMode, CallDockVariant } from '@/types/media/call';

const MODES: CallDockMode[] = ['collapsed', 'speaker', 'strip'];

export function CallModePicker({ variant }: { variant: CallDockVariant }) {
    const t = useTranslations('call.mode');

    const [mode, setMode] = useCallDockMode(variant);

    return (
        <HudSegmented
            id={`call-mode-${variant}`}
            label={t('label')}
            value={mode}
            onValueChange={setMode}
            options={MODES.map((value) => ({ value, label: t(value) }))}
        />
    );
}
