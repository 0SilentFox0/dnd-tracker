import { ReadOnlyContent } from '@/components/common/shell/ReadOnlyContent';
import { UnitEditForm } from '@/components/units/form/UnitEditForm';
import { requireCampaignMember } from '@/lib/server/campaigns/access';

export default async function EditUnitPage({
    params,
}: {
    params: Promise<{ id: string; unitId: string }>;
}) {
    const { id, unitId } = await params;

    await requireCampaignMember(id);

    return (
        <ReadOnlyContent>
            <UnitEditForm campaignId={id} unitId={unitId} />
        </ReadOnlyContent>
    );
}
