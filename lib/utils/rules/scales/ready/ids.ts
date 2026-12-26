export const READY_SCALE_IDS = ['courage'] as const;

export type ReadyScaleId = (typeof READY_SCALE_IDS)[number];

export const isReadyScaleId = (value: unknown): value is ReadyScaleId =>
    (READY_SCALE_IDS as readonly unknown[]).includes(value);
