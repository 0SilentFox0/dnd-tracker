'use client';

import { useTranslations } from 'next-intl';
import { Plus, Trash2 } from 'lucide-react';

import { ColumnRestSelect } from './ColumnRestSelect';

import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MAX_CLASS_LEVEL } from '@/lib/constants/characters/classes';
import { MAX_CLASS_COLUMNS } from '@/systems/d20/constants/classes';
import { useClassColumnsActions } from '@/systems/d20/hooks/classes/useClassColumnsActions';
import type { ClassColumn } from '@/systems/d20/types/classes';

const PASTE_SEPARATORS = /[,\t\n]/;

function ColumnValuesGrid({
    column,
    index,
    onChange,
}: {
    column: ClassColumn;
    index: number;
    onChange: (values: string[]) => void;
}) {
    const t = useTranslations('classes');

    const cells = Array.from(
        { length: MAX_CLASS_LEVEL },
        (_, i) => column.values[i] ?? ''
    );

    const setCell = (level: number, text: string) =>
        onChange(cells.map((v, j) => (j === level ? text : v)));

    const paste = (level: number, text: string) => {
        const pasted = text.split(PASTE_SEPARATORS).map((c) => c.trim());

        onChange(
            cells.map((v, j) =>
                j >= level && j - level < pasted.length ? pasted[j - level] : v
            )
        );
    };

    return (
        <div className="mt-2 grid grid-cols-5 gap-x-1.5 gap-y-2 sm:grid-cols-10">
            {cells.map((value, level) => (
                <Label
                    variant="plain"
                    key={level}
                    className="flex flex-col items-center gap-0.5"
                >
                    <span className="text-xs text-hud-muted">{level + 1}</span>
                    <Input
                        aria-label={t('columns.cellLabel', {
                            n: index + 1,
                            level: level + 1,
                        })}
                        className="h-8 px-1 text-center text-xs md:text-xs"
                        value={value}
                        onChange={(e) => setCell(level, e.target.value)}
                        onPaste={(e) => {
                            const text = e.clipboardData.getData('text');

                            if (!PASTE_SEPARATORS.test(text)) return;

                            e.preventDefault();
                            paste(level, text);
                        }}
                    />
                </Label>
            ))}
        </div>
    );
}

export function ClassColumnsEditor({
    value,
    onChange,
}: {
    value: ClassColumn[];
    onChange: (next: ClassColumn[]) => void;
}) {
    const t = useTranslations('classes');

    const { patch, setPool, add, remove } = useClassColumnsActions(
        value,
        onChange
    );

    return (
        <div className="space-y-4">
            <p className="text-xs text-muted-foreground">{t('columns.hint')}</p>
            <div className="ds-list-grid">
                {value.map((c, i) => (
                    <HudSection
                        key={i}
                        title={c.label || c.key}
                        action={
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={t('columns.remove', { n: i + 1 })}
                                onClick={() => remove(i)}
                            >
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        }
                    >
                        <div className="grid gap-2 sm:grid-cols-2">
                            <Input
                                aria-label={t('columns.keyLabel', { n: i + 1 })}
                                value={c.key}
                                onChange={(e) =>
                                    patch(i, { key: e.target.value })
                                }
                                placeholder="sneak-attack"
                            />
                            <Input
                                aria-label={t('columns.nameLabel', {
                                    n: i + 1,
                                })}
                                value={c.label}
                                onChange={(e) =>
                                    patch(i, { label: e.target.value })
                                }
                                placeholder="Sneak Attack"
                            />
                        </div>
                        <ColumnValuesGrid
                            column={c}
                            index={i}
                            onChange={(values) => patch(i, { values })}
                        />
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                            <Label
                                variant="plain"
                                className="flex items-center gap-2"
                            >
                                <Checkbox
                                    aria-label={t('columns.poolLabel', {
                                        n: i + 1,
                                    })}
                                    checked={!!c.pool}
                                    onCheckedChange={(v) =>
                                        setPool(i, v === true)
                                    }
                                />
                                {t('columns.pool')}
                            </Label>
                            {c.pool && (
                                <ColumnRestSelect
                                    index={i}
                                    value={c.pool.rest}
                                    onChange={(rest) =>
                                        patch(i, { pool: { rest } })
                                    }
                                />
                            )}
                        </div>
                    </HudSection>
                ))}
            </div>
            {value.length < MAX_CLASS_COLUMNS && (
                <Button type="button" variant="outline" size="sm" onClick={add}>
                    <Plus className="h-4 w-4" />
                    {t('columns.add')}
                </Button>
            )}
        </div>
    );
}
