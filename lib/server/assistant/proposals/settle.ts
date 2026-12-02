import type { ApplyResult, Tx } from './types';

// a failure with `settled` has already persisted its terminal status; any other failure hands the claim back
export type Settled = Extract<ApplyResult, { ok: false }> & {
    settled: 'stale' | 'rejected';
};

export async function settle(
    tx: Tx,
    proposalId: string,
    settled: Settled['settled'],
    status: Settled['status'],
    error: string
): Promise<Settled> {
    await tx.aiProposal.update({
        where: { id: proposalId },
        data: { status: settled },
    });

    return { ok: false, status, error, settled };
}
