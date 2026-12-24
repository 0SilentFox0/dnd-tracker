import { redirect } from 'next/navigation';

import { SystemDmPage } from '@/components/systems/SystemDmPage';
import { loadSystemDmPage } from '@/lib/server/systems/dm-page';

export default async function DMSystemSectionPage({
    params,
}: {
    params: Promise<{ id: string; section: string; rest?: string[] }>;
}) {
    const { id, section, rest = [] } = await params;

    const { system, view, data } = await loadSystemDmPage(id, section, rest);

    if (view?.type === 'print')
        redirect(`/campaigns/${id}/dm/print/${section}`);

    return (
        <SystemDmPage
            campaignId={id}
            section={section}
            system={system}
            view={view}
            data={data}
        />
    );
}
