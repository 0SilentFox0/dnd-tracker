import { ReadOnlyContent } from '@/components/common/shell/ReadOnlyContent';
import { SpellEditForm } from '@/components/spells/form/forms/SpellEditForm';
import { requireCampaignMember } from '@/lib/server/campaigns/access';

export default async function EditSpellPage({
    params,
}: {
    params: Promise<{ id: string; spellId: string }>;
}) {
    const { id, spellId } = await params;

    await requireCampaignMember(id);

    return (
        <ReadOnlyContent>
            <SpellEditForm campaignId={id} spellId={spellId} />
        </ReadOnlyContent>
    );
}
