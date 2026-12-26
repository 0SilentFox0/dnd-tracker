'use client';

import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { MAX_CLASS_LEVEL } from '@/lib/constants/characters/classes';
import type { resolveClassEntries } from '@/systems/d20/rules/classes/entries';
import type {
    CharacterClassEntry,
    GameClassData,
} from '@/systems/d20/types/classes';

interface ClassEntryRowProps {
    index: number;
    entry: ReturnType<typeof resolveClassEntries>[number];
    /** Classes this row may hold: its own and the ones no other row has */
    options: GameClassData[];
    onPatch(change: Partial<CharacterClassEntry>): void;
    onRemove(): void;
}

export function ClassEntryRow({
    index,
    entry,
    options,
    onPatch,
    onRemove,
}: ClassEntryRowProps) {
    const t = useTranslations('characters.form.classes');

    const n = index + 1;

    const cls = entry.class;

    const subclassOff =
        !cls || cls.subclassLevel === null || entry.level < cls.subclassLevel;

    return (
        <div className="space-y-1">
            <div className="grid grid-cols-[1fr_1fr_4.5rem_2.5rem_auto] items-center gap-2">
                <SelectField
                    aria-label={t('classN', { n })}
                    value={entry.classId}
                    onValueChange={(classId) =>
                        classId &&
                        classId !== entry.classId &&
                        onPatch({ classId, subclassId: null })
                    }
                    placeholder={t('class')}
                    options={options.map((c) => ({
                        value: c.id,
                        label: c.name,
                    }))}
                    triggerClassName="w-full"
                />
                <SelectField
                    aria-label={t('subclassN', { n })}
                    value={entry.subclassId ?? ''}
                    onValueChange={(subclassId) =>
                        onPatch({ subclassId: subclassId || null })
                    }
                    placeholder={t('subclass')}
                    options={(cls?.subclasses ?? []).map((s) => ({
                        value: s.id,
                        label: s.name,
                    }))}
                    // a subclass left from a higher level must stay removable
                    disabled={subclassOff && !entry.subclassId}
                    allowNone
                    noneLabel={t('noSubclass')}
                    triggerClassName="w-full"
                />
                <NumberInput
                    min={1}
                    max={MAX_CLASS_LEVEL}
                    emptyValue={1}
                    aria-label={t('levelN', { n })}
                    value={entry.level}
                    onChange={(level) => onPatch({ level })}
                />
                <span className="hud-sc text-center text-xs text-hud-muted">
                    {cls ? `d${cls.hitDie}` : ''}
                </span>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t('removeN', { n })}
                    onClick={onRemove}
                >
                    <X className="size-4" />
                </Button>
            </div>
            {!cls && (
                <p className="text-xs text-destructive">{t('notFound')}</p>
            )}
            {cls &&
                cls.subclassLevel !== null &&
                entry.level < cls.subclassLevel && (
                    <p className="text-xs text-muted-foreground">
                        {t('fromLevelHint', { level: cls.subclassLevel })}
                    </p>
                )}
        </div>
    );
}
