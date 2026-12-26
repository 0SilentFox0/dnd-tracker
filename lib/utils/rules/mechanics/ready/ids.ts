export const READY_MECHANIC_IDS = ['counterBlow', 'courage', 'panic'] as const;

export type ReadyMechanicId = (typeof READY_MECHANIC_IDS)[number];

export const isReadyMechanicId = (value: unknown): value is ReadyMechanicId =>
    (READY_MECHANIC_IDS as readonly unknown[]).includes(value);
