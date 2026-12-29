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
            text={{
                title: t('title'),
                warnOff: t('warnOff'),
                nameOf: (id) => t(`blocks.${id}`),
                describe: (id) => t(`about.${id}`),
            }}
            preview={(id, zone, size, look) => (
                <WorldBlockPreview
                    id={id}
                    zone={zone}
                    size={size}
                    look={look}
                    viewer={editor.view.viewer}
                />
            )}
            extras={{
                notice: <OnboardingHint id="dm.world-interface" />,
            }}
        />
    );
}
