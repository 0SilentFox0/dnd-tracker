'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { useSkillPick } from '@/systems/wfrp/hooks/public';
import { SKILL_CATALOG } from '@/systems/wfrp/rules/public';
import { SkillPickFields } from '@/systems/wfrp/ui/public';

const ADVANCED_SKILLS = SKILL_CATALOG.filter((s) => s.kind === 'advanced');

interface Props {
    cost: (advanceKey: string) => number | null;
    available: number;
    pending: boolean;
    onBuy: (advanceKey: string) => void;
}

export function NewSkillPicker({ cost, available, pending, onBuy }: Props) {
    const t = useTranslations('wfrpAdvancement.ui');

    const pick = useSkillPick();

    const { advanceKey } = pick;

    const price = advanceKey ? cost(advanceKey) : null;

    return (
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <SkillPickFields
                pick={pick}
                skills={ADVANCED_SKILLS}
                texts={{ skill: t('newSkill'), spec: t('spec') }}
                className="min-h-11"
            />
            <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={
                    !advanceKey ||
                    price === null ||
                    price > available ||
                    pending
                }
                onClick={() => {
                    if (!advanceKey) return;

                    onBuy(advanceKey);
                    pick.reset();
                }}
            >
                {price === null ? t('buyNew') : t('buy', { cost: price })}
            </Button>
        </div>
    );
}
