/** canon5e prayer overcast (p217-222): every 2 SL grants one bonus; a Blessing picks one dimension, the default is the first */
export const BLESSING_OVERCAST = [
    { dimension: 'rangeYards', per: 6 },
    { dimension: 'targets', per: 1 },
    { dimension: 'durationRounds', per: 6 },
] as const;

export type BlessingDimension = (typeof BLESSING_OVERCAST)[number]['dimension'];
