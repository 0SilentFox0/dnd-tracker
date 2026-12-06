import { redirect } from 'next/navigation';

import { NewCampaignForm } from '@/components/campaigns/NewCampaignForm';
import { getAuthUser } from '@/lib/auth';
import { canCreateCampaign } from '@/lib/server/campaigns/campaign-limit';

export default async function NewCampaignPage() {
    const user = await getAuthUser();

    if (user && !(await canCreateCampaign(user.id))) redirect('/campaigns');

    return <NewCampaignForm />;
}
