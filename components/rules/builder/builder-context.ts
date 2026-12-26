import { type ComponentType, createContext, useContext } from 'react';

import type { RulesSectionProps } from '@/components/systems/types';
import { type RulesFormState, type useRulesForm } from '@/lib/hooks/rules-form';
import type { GroupView } from '@/lib/utils/rules/builder/group-view';
import type { RulesGroup } from '@/lib/utils/rules/builder/groups';
import type { SectionMap } from '@/lib/utils/rules/sections';

export interface RulesBuilder {
    campaignId: string;
    rules: ReturnType<typeof useRulesForm>;
    form: RulesFormState;
    active: SectionMap;
    editors: Partial<Record<string, ComponentType<RulesSectionProps>>>;
    views: GroupView[];
    dirty: ReadonlySet<string>;
    labelOf: (key: string) => string;
    descriptionOf: (key: string) => string;
    hrefOf: (group: RulesGroup, subgroup?: string) => string;
}

export const BuilderContext = createContext<RulesBuilder | null>(null);

export function useRulesBuilder(): RulesBuilder {
    const ctx = useContext(BuilderContext);

    if (!ctx) throw new Error('useRulesBuilder outside RulesBuilderProvider');

    return ctx;
}
