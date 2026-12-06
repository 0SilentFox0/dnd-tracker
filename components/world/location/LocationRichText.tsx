'use client';

import { LocationReadTable } from './table/LocationReadTable';

import { ScenarioRichText } from '@/components/scenario/page/ScenarioRichText';
import type { RichDoc } from '@/types/scenario';

export function LocationRichText({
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
            renderTable={(rows) => <LocationReadTable rows={rows} />}
        />
    );
}
