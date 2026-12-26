import { redirect } from 'next/navigation';

import { ReadOnlyContent } from '@/components/common/shell/ReadOnlyContent';
import { FeatForm } from '@/components/feats/FeatForm';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { findFeatRow } from '@/lib/server/content/page-rows';
import { toFeatEditData } from '@/lib/utils/feats/row';

export default async function EditFeatPage({
    params,
}: {
    params: Promise<{ id: string; featId: string }>;
}) {
    const { id, featId } = await params;

    await requireCampaignMember(id);

    const row = await findFeatRow(id, featId);

    if (!row) redirect(`/campaigns/${id}/dm/feats`);

    return (
        <ReadOnlyContent>
            <FeatForm campaignId={id} feat={toFeatEditData(row)} />
        </ReadOnlyContent>
    );
}
