import type { PlanRoster } from '@/lib/hooks/battles';
import type { PlanAction } from '@/types/battle-plan';

export interface ActionFormProps<T extends PlanAction['type']> {
    action: Extract<PlanAction, { type: T }>;
    roster: PlanRoster;
    campaignId: string;
    /** Server issue paths relative to this action (empty when valid) */
    issues: string[];
    onChange: (action: Extract<PlanAction, { type: T }>) => void;
    addToReserve?: () => void;
    /** Refs present in the stored plan; ids among them that left the reserve were revealed */
    storedRefs?: ReadonlySet<string>;
}
