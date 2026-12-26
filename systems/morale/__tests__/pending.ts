import type { PendingMoraleCheckPayload } from '@/systems/morale/rules/check/threshold';
import { pendingMoraleOf, withPendingMorale } from '@/systems/morale/rules/state';

export const pendingSlot = (payload: unknown) =>
    withPendingMorale(undefined, payload as PendingMoraleCheckPayload | null);

export { pendingMoraleOf };
