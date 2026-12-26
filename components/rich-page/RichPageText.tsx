'use client';

import { PageReadTable } from './table/PageReadTable';

import { ScenarioRichText } from '@/components/scenario/page/ScenarioRichText';
import type { RichDoc } from '@/types/campaign/scenario';

export function RichPageText({
    doc,
    campaignId,
}: {
    doc: RichDoc;
    campaignId: string;
}) {
    return (
        <ScenarioRichText
            doc={doc}
            campaignId={campaignId}
            renderTable={(rows) => <PageReadTable rows={rows} />}
        />
    );
}
