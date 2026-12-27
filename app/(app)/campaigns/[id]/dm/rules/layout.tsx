import SystemLayout from '@/app/(app)/campaigns/[id]/system-layout';
import { RulesBuilderProvider } from '@/components/rules/builder/RulesBuilder';
import { RulesActionsProvider } from '@/components/rules/share/MechanicActions';
import { RulesRouteSkeleton } from '@/components/rules/skeleton/RulesRouteSkeleton';
import { RouteScope } from '@/lib/i18n/scopes/route-scope';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { rulesActionsOf } from '@/lib/server/campaigns/rules-share/features';

export default async function Layout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const { campaign } = await requireCampaignDM(id);

    const actions = await rulesActionsOf(campaign);

    return (
        <RouteScope route="[id]/dm/rules" campaignId={id}>
            <SystemLayout params={params} fallback={<RulesRouteSkeleton />}>
                <RulesActionsProvider value={actions}>
                    <RulesBuilderProvider campaignId={id}>
                        {children}
                    </RulesBuilderProvider>
                </RulesActionsProvider>
            </SystemLayout>
        </RouteScope>
    );
}
