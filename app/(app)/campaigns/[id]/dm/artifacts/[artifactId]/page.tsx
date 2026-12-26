import { redirect } from 'next/navigation';

import { ArtifactEditForm } from '@/components/artifacts/form/ArtifactEditForm';
import {
    findArtifactRow,
    listArtifactSetOptions,
} from '@/lib/server/artifacts/page-loaders';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { toArtifactData } from '@/lib/utils/artifacts/to-artifact-data';

export default async function EditArtifactPage({
    params,
}: {
    params: Promise<{ id: string; artifactId: string }>;
}) {
    const { id, artifactId } = await params;

    await requireCampaignDM(id);

    const artifact = await findArtifactRow(id, artifactId);

    if (!artifact) {
        redirect(`/campaigns/${id}/dm/artifacts`);
    }

    const artifactSets = await listArtifactSetOptions(id);

    return (
        <>
            <ArtifactEditForm
                campaignId={id}
                artifact={toArtifactData(artifact)}
                artifactSets={artifactSets}
            />
        </>
    );
}
