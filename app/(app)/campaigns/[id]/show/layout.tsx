import SystemLayout from '@/app/(app)/campaigns/[id]/system-layout';
import { ShowSkeletonViewer } from '@/components/show/skeleton/show-skeleton-viewer';
import { ShowStageSkeleton } from '@/components/show/skeleton/ShowStageSkeleton';
import { RouteScope } from '@/lib/i18n/scopes/route-scope';
import { requireCampaignMember } from '@/lib/server/campaigns/access';

export default async function Layout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    // cached per request, the page repeats the same lookup
    const { isDM } = await requireCampaignMember(id);

    return (
        <RouteScope route="[id]/show" campaignId={id}>
            <ShowSkeletonViewer isDM={isDM} campaignId={id}>
                <SystemLayout params={params} fallback={<ShowStageSkeleton />}>
                    {children}
                </SystemLayout>
            </ShowSkeletonViewer>
        </RouteScope>
    );
}
