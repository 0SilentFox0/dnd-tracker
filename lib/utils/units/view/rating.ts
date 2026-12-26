import { moduleVocab } from '@/lib/utils/rules/systems/vocab';

const LABELS = new Map(
    moduleVocab('unitRatings').map((r) => [r.value, r.id] as const)
);

export const isUnitRating = (v: number): boolean => LABELS.has(v);

export const ratingLabel = (v: number): string => LABELS.get(v) ?? String(v);
