'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import type { InspectorDraft } from './EditorInspector';
import { PagePropertiesForm } from './PagePropertiesForm';

import { Disclosure } from '@/components/ui/disclosure';
import type { PageForm } from '@/lib/hooks/scenario';
import type { ScenarioPage } from '@/types/campaign/scenario';

export function PagePanel({
    campaignId,
    page,
    draft,
    form,
}: {
    campaignId: string;
    page: ScenarioPage;
    draft: InspectorDraft;
    form: PageForm;
}) {
    const t = useTranslations('scenario.props');

    const tStatuses = useTranslations('scenario.pageStatuses');

    const about = [tStatuses(form.values.status), form.values.arc.trim()]
        .filter(Boolean)
        .join(' · ');

    // mounted on first open: the form loads the roster
    const [opened, setOpened] = useState(false);

    return (
        <div className="sd-panel">
            <Disclosure
                summary={
                    <>
                        <span>{t('title')}</span>
                        <span className="sd-page-about" aria-hidden title={about}>
                            {about}
                        </span>
                    </>
                }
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
                        form={form}
                    />
                )}
            </Disclosure>
        </div>
    );
}
