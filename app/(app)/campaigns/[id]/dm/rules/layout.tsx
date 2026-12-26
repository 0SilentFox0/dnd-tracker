import SystemLayout from '@/app/(app)/campaigns/[id]/system-layout';
import { RulesBuilderProvider } from '@/components/rules/builder/RulesBuilder';
import { RulesRouteSkeleton } from '@/components/rules/skeleton/RulesRouteSkeleton';
import { RouteScope } from '@/lib/i18n/scopes/route-scope';

export default async function Layout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    return (
        <RouteScope route="[id]/dm/rules" campaignId={id}>
            <SystemLayout params={params} fallback={<RulesRouteSkeleton />}>
                <RulesBuilderProvider campaignId={id}>
                    {children}
                </RulesBuilderProvider>
            </SystemLayout>
        </RouteScope>
    );
}
