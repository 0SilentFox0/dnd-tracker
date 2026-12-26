'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { ChoiceRow } from './ChoiceRow';

import { Button } from '@/components/ui/button';
import { ABILITY_SCORE_CAP } from '@/lib/constants/abilities';
import { useErrorTotals, useRowKeys } from '@/lib/hooks/common';
import { CHOICE_KINDS } from '@/systems/d20/constants/choices';
import { choiceSlug } from '@/systems/d20/rules/choices/definitions/slug';
import type {
    Choice,
    ChoiceKind,
    ChoiceOwner,
} from '@/systems/d20/types/choices';
import type { ClassColumn } from '@/systems/d20/types/classes';

interface ChoiceListEditorProps {
    campaignId: string;
    owner: ChoiceOwner;
    value: Choice[];
    onChange: (next: Choice[]) => void;
    classColumns?: readonly ClassColumn[];
    onValidityChange?: (ok: boolean, errorCount: number) => void;
}

const KIND_DEFAULTS: Record<ChoiceKind, Partial<Choice>> = {
    option: { options: [] },
    feat: { featTypes: ['general'] },
    skill: {},
    expertise: {},
    abilityScore: { points: 2, max: ABILITY_SCORE_CAP },
    spell: { spells: { lists: [], minLevel: 0, maxLevel: 0 } },
};

export function ChoiceListEditor({
    campaignId,
    owner,
    value,
    onChange,
    classColumns = [],
    onValidityChange,
}: ChoiceListEditorProps) {
    const t = useTranslations('choices');

    const { report, drop } = useErrorTotals(onValidityChange);

    const { keys, removeAt } = useRowKeys(value.length);

    const kinds = CHOICE_KINDS.filter((k) => owner !== 'feat' || k !== 'feat');

    const update = (i: number, patch: Partial<Choice>) =>
        onChange(value.map((c, k) => (k === i ? { ...c, ...patch } : c)));

    const switchKind = (i: number, kind: ChoiceKind) => {
        const { id, label, level, count, description, lineage } = value[i];

        onChange(
            value.map((c, k) =>
                k === i
                    ? {
                          id,
                          label,
                          level,
                          count,
                          ...(description && { description }),
                          ...(lineage && { lineage }),
                          kind,
                          ...KIND_DEFAULTS[kind],
                      }
                    : c
            )
        );
    };

    const [fresh, setFresh] = useState<number | null>(null);

    const add = () => {
        setFresh(value.length);
        onChange([
            ...value,
            {
                id: choiceSlug(
                    'choice',
                    value.map((c) => c.id)
                ),
                label: t('list.newChoice'),
                level: 1,
                count: 1,
                kind: 'skill',
            },
        ]);
    };

    const remove = (i: number) => {
        drop(`c${keys[i]}`);
        removeAt(i);
        onChange(value.filter((_, k) => k !== i));
    };

    return (
        <div className="ds-list-grid">
            {value.map((choice, i) => (
                <ChoiceRow
                    key={keys[i]}
                    index={i}
                    choice={choice}
                    owner={owner}
                    kinds={kinds}
                    actions={{
                        onPatch: (patch) => update(i, patch),
                        onSwitchKind: (kind) => switchKind(i, kind),
                        onRemove: () => remove(i),
                    }}
                    options={{
                        campaignId,
                        classColumns,
                        errors: { report, drop, prefix: `c${keys[i]}` },
                    }}
                    defaultOpen={fresh === i || value.length === 1}
                />
            ))}
            <Button type="button" variant="outline" size="sm" onClick={add}>
                <Plus className="h-4 w-4" />
                {t('list.add')}
            </Button>
        </div>
    );
}
