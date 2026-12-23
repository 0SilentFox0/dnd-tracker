import { readArtifactRefs } from '@/lib/server/artifacts/read-artifact-refs';

export async function GET(
    _req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    return readArtifactRefs({ id: (await params).id });
}
