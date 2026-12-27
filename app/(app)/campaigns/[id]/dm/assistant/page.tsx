import { AssistantWorkspace } from '@/components/ai/assistant/AssistantWorkspace';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
export default async function AssistantPage({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ intent?: string; ask?: string }>;
}) {
    const { id } = await params;

    const { campaign } = await requireCampaignDM(id);

    const { intent, ask } = await searchParams;

    return (
        <AssistantWorkspace
            key={`${id}:${intent ?? ''}:${ask ?? ''}`}
            campaignId={id}
            campaignName={campaign.name}
            initialIntentId={
                typeof intent === 'string' &&
                /^[A-Za-z0-9_-]{1,100}$/.test(intent)
                    ? intent
                    : undefined
            }
            // a known word only: nothing from the address reaches the box
            draft={ask === 'mechanic' ? 'mechanic' : undefined}
        />
    );
}
