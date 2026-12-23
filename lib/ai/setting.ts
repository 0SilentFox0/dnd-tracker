import type { Ruleset } from '@/lib/utils/rules/schema';
import { type AiSetting, metaOf } from '@/lib/utils/rules/systems/meta';

const NEUTRAL: AiSetting = {
    campaign: 'a fantasy tabletop campaign',
    portrait: 'Fantasy character portrait',
};

export const aiSettingOf = ({ system }: Pick<Ruleset, 'system'>): AiSetting =>
    metaOf(system.key)?.aiSetting ?? NEUTRAL;
