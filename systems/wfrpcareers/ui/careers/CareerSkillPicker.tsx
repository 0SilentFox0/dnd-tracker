'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { useSkillPick } from '@/systems/wfrp/hooks/public';
import { SKILL_CATALOG } from '@/systems/wfrp/rules/public';
import { SkillPickFields } from '@/systems/wfrp/ui/public';

export function CareerSkillPicker({
    onAdd,
}: {
    onAdd: (advanceKey: string) => void;
}) {
    const t = useTranslations('wfrpCareers.form');

    const pick = useSkillPick({ anySpec: true });

    return (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <SkillPickFields
                pick={pick}
                skills={SKILL_CATALOG}
                texts={{
                    skill: t('skill'),
                    spec: t('spec'),
                    specPlaceholder: t('anySpec'),
                }}
                className="min-h-11"
            />
            <Button
                type="button"
                variant="outline"
                disabled={!pick.advanceKey}
                onClick={() => {
                    if (!pick.advanceKey) return;

                    onAdd(pick.advanceKey);
                    pick.reset();
                }}
            >
                {t('add')}
            </Button>
        </div>
    );
}
