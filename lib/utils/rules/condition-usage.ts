import type { ConditionUsage } from '@/types/campaign/campaigns';

export const isConditionUsed = (usage: ConditionUsage) =>
    Object.values(usage).some((list) => list.length > 0);
