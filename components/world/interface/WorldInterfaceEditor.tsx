'use client';

import { useTranslations } from 'next-intl';

import { WORLD_SCREEN } from './screen';
import { WorldBlockPreview } from './world-preview';

import { LayoutEditorPage } from '@/components/interface-editor/LayoutEditorPage';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { useLayoutEditor } from '@/lib/hooks/battle-interface';

export function WorldInterfaceEditor({ campaignId }: { campaignId: string }) {
    const t = useTranslations('worldInterface');

    const editor = useLayoutEditor(campaignId, WORLD_SCREEN);

    return (
        <LayoutEditorPage
            campaignId={campaignId}
            editor={editor}
            title={t('title')}
            nameOf={(id) => t(`blocks.${id}`)}
            warnOffText={t('warnOff')}
            preview={(id, zone, size) => (
                <WorldBlockPreview id={id} zone={zone} size={size} />
            )}
            notice={
                <OnboardingHint id="dm.world-interface" className="mb-3" />
            }
        />
    );
}
