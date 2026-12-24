'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { skillName, specName } from './skill-label';
import { SkillAdvanceRow } from './SkillAdvanceRow';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import type { SectionBinding } from '@/lib/utils/characters/form/bindings';
import { SPEC_RE } from '@/systems/wfrp/rules/characteristics/constants';
import type { Characteristics } from '@/systems/wfrp/rules/characteristics/keys';
import {
    SKILL_CATALOG,
    skillAdvanceKey,
    skillDef,
} from '@/systems/wfrp/rules/skills/catalog';

const isSpecValid = (def: ReturnType<typeof skillDef>, spec: string) =>
    def?.spec === 'none' ||
    (def?.spec === 'fixed' && !!def.specs?.includes(spec)) ||
    (def?.spec === 'open' && SPEC_RE.test(spec));

export function SkillAdvancesEditor({
    binding: { data, set },
}: {
    binding: SectionBinding<Characteristics>;
}) {
    const t = useTranslations('characters.wfrp');

    const tg = useTranslations('gameTerms');

    const [query, setQuery] = useState('');

    const [skill, setSkill] = useState('');

    const [spec, setSpec] = useState('');

    const needle = query.trim().toLowerCase();

    const options = SKILL_CATALOG.filter(
        (s) =>
            !needle ||
            skillName(tg, s.key).toLowerCase().includes(needle) ||
            s.key.includes(needle)
    ).map((s) => ({ value: s.key, label: skillName(tg, s.key) }));

    const def = skillDef(skill);

    const specValue = spec.trim().toLowerCase();

    const entries = Object.entries(data.skillAdvances);

    const setAdvances = (key: string, value: number) =>
        set('skillAdvances', { ...data.skillAdvances, [key]: value });

    const add = () => {
        if (!def || !isSpecValid(def, specValue)) return;

        const key = skillAdvanceKey(
            def.key,
            def.spec === 'none' ? undefined : specValue
        );

        setAdvances(key, data.skillAdvances[key] ?? 1);
        setSkill('');
        setSpec('');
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
                <SelectField
                    aria-label={t('skill')}
                    value={skill}
                    onValueChange={(v) => {
                        setSkill(v);
                        setSpec('');
                    }}
                    options={options}
                    placeholder={t('skill')}
                    triggerClassName="w-full"
                />
                {def?.spec === 'fixed' && (
                    <SelectField
                        aria-label={t('spec')}
                        value={spec}
                        onValueChange={setSpec}
                        options={(def.specs ?? []).map((s) => ({
                            value: s,
                            label: specName(tg, def.key, s),
                        }))}
                        placeholder={t('spec')}
                        triggerClassName="w-full"
                    />
                )}
                {def?.spec === 'open' && (
                    <Input
                        aria-label={t('spec')}
                        placeholder={t('spec')}
                        value={spec}
                        onChange={(e) => setSpec(e.target.value)}
                    />
                )}
                <Button
                    type="button"
                    variant="outline"
                    disabled={!def || !isSpecValid(def, specValue)}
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
