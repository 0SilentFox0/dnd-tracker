'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import type { InspectorDraft } from './EditorInspector';
import { PagePropertiesForm } from './PagePropertiesForm';

import { Disclosure } from '@/components/ui/disclosure';
import type { ScenarioPage } from '@/types/scenario';

export function PagePanel({
    campaignId,
    page,
    draft,
}: {
    campaignId: string;
    page: ScenarioPage;
    draft: InspectorDraft;
}) {
    const t = useTranslations('scenario.props');

    // mounted on first open (the form loads the roster), then kept so typed values survive closing
    const [opened, setOpened] = useState(false);

    return (
        <div className="sd-panel">
            <Disclosure
                summary={t('title')}
                onOpenChange={(open) => open && setOpened(true)}
                className="border-b-0"
                triggerClassName="sd-page-toggle"
                headingLevel={2}
            >
                {opened && (
                    <PagePropertiesForm
                        campaignId={campaignId}
                        page={page}
                        draft={draft}
                    />
                )}
            </Disclosure>
        </div>
    );
}
