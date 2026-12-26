'use client';

import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { ChoiceOptionRow } from './ChoiceOptionRow';

import { Button } from '@/components/ui/button';
import { useRowKeys } from '@/lib/hooks/common';
import { choiceSlug } from '@/systems/d20/rules/choices/definitions/slug';
import type { ChoiceOption, ChoiceOwner } from '@/systems/d20/types/choices';
import type { ClassColumn } from '@/systems/d20/types/classes';

interface ChoiceOptionsEditorProps {
    campaignId: string;
    owner: ChoiceOwner;
    value: ChoiceOption[];
    onChange: (next: ChoiceOption[]) => void;
    classColumns?: readonly ClassColumn[];
    errors: {
        report: (key: string, count: number) => void;
        drop: (key: string) => void;
        prefix: string;
    };
}

/** `requires` points at sibling ids and the server refuses one that names nobody */
function retarget(options: ChoiceOption[], from: string, to?: string) {
    if (options.filter((o) => o.id === from).length > 1) return options;

    return options.map((o) => {
        if (!o.requires?.includes(from)) return o;

        const requires = o.requires.flatMap((r) =>
            r !== from ? [r] : to === undefined ? [] : [to]
        );

        return { ...o, requires: requires.length ? requires : undefined };
    });
}

export function ChoiceOptionsEditor({
    campaignId,
    owner,
    value,
    onChange,
    classColumns,
    errors,
}: ChoiceOptionsEditorProps) {
    const t = useTranslations('choices');

    const { keys, removeAt } = useRowKeys(value.length);

    const set = (i: number, patch: Partial<ChoiceOption>) => {
        const followed =
            patch.id === undefined || patch.id === value[i].id
                ? value
                : retarget(value, value[i].id, patch.id);

        onChange(followed.map((o, k) => (k === i ? { ...o, ...patch } : o)));
    };

    const rename = (i: number, name: string) => {
        const others = value.filter((_, k) => k !== i).map((o) => o.id);

        const fresh =
            !value[i].name || value[i].id === choiceSlug(value[i].name, others);

        set(i, { name, ...(fresh && { id: choiceSlug(name, others) }) });
    };

    return (
        <div className="space-y-3">
            {value.map((option, i) => {
                const optionKey = `${errors.prefix}-o${keys[i]}`;

                return (
                    <ChoiceOptionRow
                        key={keys[i]}
                        fieldId={optionKey}
                        option={option}
                        siblings={value}
                        source={{ campaignId, owner, classColumns }}
                        actions={{
                            onPatch: (patch) => set(i, patch),
                            onRename: (name) => rename(i, name),
                            onRemove: () => {
                                errors.drop(optionKey);
                                removeAt(i);
                                onChange(
                                    retarget(value, option.id).filter(
                                        (_, k) => k !== i
                                    )
                                );
                            },
                            onAbilityErrors: (n) => errors.report(optionKey, n),
                        }}
                    />
                );
            })}
            <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                    onChange([
                        ...value,
                        {
                            id: choiceSlug(
                                'option',
                                value.map((o) => o.id)
                            ),
                            name: '',
                            abilities: [],
                        },
                    ])
                }
            >
                <Plus className="h-4 w-4" />
                {t('options.add')}
            </Button>
        </div>
    );
}
