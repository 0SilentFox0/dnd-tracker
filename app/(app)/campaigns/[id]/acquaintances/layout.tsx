import SystemLayout from '@/app/(app)/campaigns/[id]/system-layout';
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
        <RouteScope route="[id]/acquaintances" campaignId={id}>
            <SystemLayout params={params}>{children}</SystemLayout>
        </RouteScope>
    );
}
