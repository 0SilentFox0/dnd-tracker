import type { Ruleset } from '@/lib/utils/battle/kit';

type RetaliationRules = Pick<Ruleset['actions'], 'retaliation'>;

export const retaliationRules = ({ actions }: Ruleset): RetaliationRules => ({
    retaliation: actions.retaliation,
});
