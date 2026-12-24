'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { skillName } from './skill-label';
import { SkillAdvanceRow } from './SkillAdvanceRow';
import { SkillPickFields } from './SkillPickFields';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { SectionBinding } from '@/lib/utils/battle/kit';
import { useSkillPick } from '@/systems/wfrp/hooks/useSkillPick';
import type { Characteristics } from '@/systems/wfrp/rules/characteristics/keys';
import { SKILL_CATALOG } from '@/systems/wfrp/rules/skills/catalog';

export function SkillAdvancesEditor({
    binding: { data, set },
}: {
    binding: SectionBinding<Characteristics>;
}) {
    const t = useTranslations('characters.wfrp');

    const tg = useTranslations('gameTerms');

    const [query, setQuery] = useState('');

    const pick = useSkillPick();

    const needle = query.trim().toLowerCase();

    const skills = SKILL_CATALOG.filter(
        (s) =>
            !needle ||
            skillName(tg, s.key).toLowerCase().includes(needle) ||
            s.key.includes(needle)
    );

    const entries = Object.entries(data.skillAdvances);

    const setAdvances = (key: string, value: number) =>
        set('skillAdvances', { ...data.skillAdvances, [key]: value });

    const add = () => {
        const key = pick.advanceKey;

        if (!key) return;

        setAdvances(key, data.skillAdvances[key] ?? 1);
        pick.reset();
    };

    const remove = (key: string) =>
        set(
            'skillAdvances',
            Object.fromEntries(entries.filter(([k]) => k !== key))
        );

    return (
        <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
                <Input
                    aria-label={t('skillSearch')}
                    placeholder={t('skillSearch')}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                />
                <SkillPickFields
                    pick={pick}
                    skills={skills}
                    texts={{ skill: t('skill'), spec: t('spec') }}
                />
                <Button
                    type="button"
                    variant="outline"
                    disabled={!pick.advanceKey}
                    onClick={add}
                >
                    {t('addSkill')}
                </Button>
            </div>
            {entries.length === 0 && (
                <p className="text-xs text-hud-muted">{t('noSkillAdvances')}</p>
            )}
            <ul className="space-y-1">
                {entries.map(([key, value]) => (
                    <SkillAdvanceRow
                        key={key}
                        advanceKey={key}
                        value={value}
                        onChange={(v) => setAdvances(key, v)}
                        onRemove={() => remove(key)}
                    />
                ))}
            </ul>
        </div>
    );
}
