import { LEGEND_KINDS } from '@/lib/constants/campaign/scenario';
import type { Translator } from '@/lib/i18n/translate/translator';
import type { LegendEntry } from '@/types/campaign/scenario';

export const buildDefaultLegend = (t: Translator): LegendEntry[] =>
    LEGEND_KINDS.map((kind) => ({ kind, label: t(`legendKinds.${kind}`) }));
