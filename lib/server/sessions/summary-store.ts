import 'server-only';
import type { SessionSummary } from '@/types/sessions';

export async function buildAndStoreSummary(
    _sessionId: string
): Promise<SessionSummary | null> {
    return null;
}
