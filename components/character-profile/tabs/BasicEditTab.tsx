'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';

import { CharacterBasicInfo } from '@/components/characters/basic/CharacterBasicInfo';
import { CharacterHpPreview } from '@/components/characters/stats/CharacterHpPreview';
import { systemUiOf } from '@/components/systems';
import { Button } from '@/components/ui/button';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import type { DmCharacterEditor } from '@/lib/hooks/characters';
import { useClassMode } from '@/systems/d20/hooks/classes';
import { useCampaignSystem } from '@/lib/hooks/systems';
import { characterBaseHp } from '@/lib/utils/characters/hero-hp';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';
import { resolveClassEntries } from '@/lib/utils/characters/class-entries';

export function BasicEditTab({ editor }: { editor: DmCharacterEditor }) {
    const { form, options } = editor;

    const t = useTranslations('characterProfile.basic');

    const { campaignId, sheet } = useProfile();

    const classMode = useClassMode(campaignId);

    const [converting, setConverting] = useState(false);

    const hasEntries = (form.basicInfo.data.classes ?? []).length > 0;

    const classEntries = resolveClassEntries(
        form.basicInfo.data.classes ?? [],
        classMode.byId
    );

    const { data: rules } = useCampaignRules(campaignId);

    const { def, system } = useCampaignSystem(campaignId, sheet.system);

    const ui = systemUiOf(system.key, system.modules);

    const ClassField = ui.hero?.ClassField;

    const classUi =
        !!ClassField && classMode.enabled && (hasEntries || converting);

    const classHp =
        rules && classUi && classEntries.some((e) => e.class)
            ? characterBaseHp(
                  {
                      level: form.basicInfo.data.level,
                      constitution: form.abilityScores.data.constitution,
                  },
                  { entries: classEntries, rules }
              )
            : null;

    const hp = classHp
        ? {
              total: classHp.total,
              lines: classHp.breakdown.map((b) => ({ ...b, value: '' })),
          }
        : sheet.hp;

    return (
        <CharacterBasicInfo
            basicInfo={form.basicInfo}
            campaignMembers={options.members}
            races={options.races}
            hide={{
                progression: ui.hideProgression,
                lineage: !def.lineage,
                class: !statColumnsOf(def).has('classes'),
                alignment: !def.identity.alignments,
                archetype: !statColumnsOf(def).has('archetype'),
            }}
            classMode={
                classUi ? { ...classMode, Field: ClassField } : undefined
            }
            classSlots={{
                action:
                    classMode.enabled && ClassField && !classUi ? (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setConverting(true)}
                        >
                            {t('toClasses')}
                        </Button>
                    ) : undefined,
                aside: (
                    <div className="ds-inset p-2 @[56rem]:w-72">
                        <CharacterHpPreview hp={hp} />
                    </div>
                ),
            }}
        />
    );
}
