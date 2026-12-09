import { applyCleanse } from '@/lib/utils/abilities/registry/effects/state';
import type { EffectDefinition } from '@/lib/utils/abilities/registry/effects/types';
import { TARGET_FIELD } from '@/lib/utils/abilities/registry/fields';
import { conditionKeysAll, conditionKeySegment } from '@/lib/utils/abilities/registry/labels';
import { seg, type Segment } from '@/lib/utils/abilities/segments';

type Cleanse = Parameters<EffectDefinition<'cleanse'>['describe']>[0];

function describeCleanse(e: Cleanse): Segment[] {
    const what: Segment[] = [
        ...(e.conditions ?? []).map((c) => conditionKeySegment(c)),
        ...(e.spellIds ? [seg('summary.effects.cleanseSpells')] : []),
        ...(e.exhaustion ? [seg('summary.effects.cleanseExhaustion')] : []),
        ...(e.reductions ? [seg('summary.effects.cleanseReductions')] : []),
    ];

    return what.length
        ? [seg('summary.effects.cleanseFiltered', { what })]
        : [
              seg('summary.effects.cleanse', {
                  includeConditions: e.includeConditions ? 'yes' : 'no',
              }),
          ];
}

export const CLEANSE_ROW: EffectDefinition<'cleanse'> = {
    kind: 'cleanse',
    static: false,
    fields: [
        { name: 'includeConditions', input: 'toggle', optional: true },
        { name: 'includeBuffs', input: 'toggle', optional: true },
        {
            name: 'conditions',
            input: 'multiselect',
            optional: true,
            get options() {
                return conditionKeysAll().map((value) => ({ value }));
            },
        },
        { name: 'spellIds', input: 'spells', optional: true },
        { name: 'exhaustion', input: 'number', optional: true },
        { name: 'reductions', input: 'toggle', optional: true },
        TARGET_FIELD,
    ],
    describe: describeCleanse,
    apply: applyCleanse,
};
