export const READY_MECHANIC_IDS = ['counterBlow'] as const;

export type ReadyMechanicId = (typeof READY_MECHANIC_IDS)[number];
