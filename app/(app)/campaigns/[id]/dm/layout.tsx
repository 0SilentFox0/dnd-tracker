import type { ReactNode } from 'react';

import SystemLayout from '@/app/(app)/campaigns/[id]/system-layout';
import { ContentAccessProvider } from '@/lib/hooks/common';
import { requireCampaignMember } from '@/lib/server/campaigns/access';

export default async function DmLayout({
    children,
    params,
}: {
    children: ReactNode;
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const { isDM } = await requireCampaignMember(id);

    return (
        <ContentAccessProvider canEdit={isDM}>
            <SystemLayout params={params}>{children}</SystemLayout>
        </ContentAccessProvider>
    );
}
