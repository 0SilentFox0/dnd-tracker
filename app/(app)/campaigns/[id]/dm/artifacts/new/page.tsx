import { ArtifactCreateForm } from '@/components/artifacts/form/ArtifactCreateForm';
import { listArtifactSetOptions } from '@/lib/server/artifacts/page-loaders';
import { requireCampaignDM } from '@/lib/server/campaigns/access';

export default async function NewArtifactPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    await requireCampaignDM(id);

    const artifactSets = await listArtifactSetOptions(id);

    return <ArtifactCreateForm campaignId={id} artifactSets={artifactSets} />;
}
