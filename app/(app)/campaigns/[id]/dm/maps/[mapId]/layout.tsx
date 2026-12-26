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
        <RouteScope route="[id]/dm/maps/[mapId]" campaignId={id}>
            {children}
        </RouteScope>
    );
}
