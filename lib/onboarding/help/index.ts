import { ACCOUNT_ARTICLES } from './areas/account';
import { AI_ARTICLES } from './areas/ai';
import { BATTLE_ARTICLES } from './areas/battle';
import { CAMPAIGN_ARTICLES } from './areas/campaign';
import { HERO_ARTICLES } from './areas/hero';
import { LIBRARIES_ARTICLES } from './areas/libraries';
import { MAPS_ARTICLES } from './areas/maps';
import { MEDIA_ARTICLES } from './areas/media';
import { RULES_ARTICLES } from './areas/rules';
import { SCENARIO_ARTICLES } from './areas/scenario';
import { START_ARTICLES } from './areas/start';
import { WORLD_ARTICLES } from './areas/world';

import type { HelpArticleDef } from '@/lib/onboarding/types';
import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';

const METAS: readonly SystemMeta[] = SYSTEM_META;

export const HELP_ARTICLES: HelpArticleDef[] = [
    ...START_ARTICLES,
    ...CAMPAIGN_ARTICLES,
    ...HERO_ARTICLES,
    ...BATTLE_ARTICLES,
    ...MAPS_ARTICLES,
    ...WORLD_ARTICLES,
    ...LIBRARIES_ARTICLES,
    ...SCENARIO_ARTICLES,
    ...MEDIA_ARTICLES,
    ...RULES_ARTICLES,
    ...AI_ARTICLES,
    ...ACCOUNT_ARTICLES,
    ...METAS.flatMap((m) => m.help ?? []),
];

export const getHelpArticle = (slug: string) =>
    HELP_ARTICLES.find((a) => a.slug === slug);

export const helpSystemOf = (slug: string) =>
    METAS.find((m) => m.help?.some((a) => a.slug === slug));
