import { notFound } from 'next/navigation';

import { SessionPageClient } from './page-client';

import { RouteScope } from '@/lib/i18n/scopes/route-scope';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { getSessionDetail } from '@/lib/server/sessions/service';

export default async function SessionDetailPage({
    params,
}: {
    params: Promise<{ id: string; sessionId: string }>;
}) {
    const { id, sessionId } = await params;

    await requireCampaignDM(id);

    const detail = await getSessionDetail(id, sessionId);

    if (!detail) notFound();

    return (
        <RouteScope route="[id]/dm/sessions/[sessionId]" campaignId={id}>
            <SessionPageClient campaignId={id} initial={detail} />
        </RouteScope>
    );
}
