import { notFound } from 'next/navigation';

import { SystemDmPage } from '@/components/systems/SystemDmPage';
import { loadSystemDmPage } from '@/lib/server/systems/dm-page';

export default async function PrintSystemSectionPage({
    params,
}: {
    params: Promise<{ id: string; section: string }>;
}) {
    const { id, section } = await params;

    const { system, view, data } = await loadSystemDmPage(id, section, [
        'print',
    ]);

    if (view?.type !== 'print') notFound();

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
