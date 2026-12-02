import { rejectProposalHandler } from '../../../ai-handlers/proposals';

export async function POST(
    _req: Request,
    { params }: { params: Promise<{ id: string; proposalId: string }> }
) {
    const { id, proposalId } = await params;

    return rejectProposalHandler(id, proposalId);
}
