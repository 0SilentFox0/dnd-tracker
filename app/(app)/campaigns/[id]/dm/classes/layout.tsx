import { RouteScope } from '@/lib/i18n/scopes/route-scope';
import { dmSectionLayout } from '@/lib/server/campaigns/pages/dm-section-layout';

const Section = dmSectionLayout('classes');

export default async function Layout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    return (
        <RouteScope route="[id]/dm/classes" campaignId={id}>
            <Section params={params}>{children}</Section>
        </RouteScope>
    );
}
