'use client';

import { useTranslations } from 'next-intl';

import { ClassEntryRow } from './ClassEntryRow';

import { Button } from '@/components/ui/button';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import { resolveClassEntries } from '@/systems/d20/rules/classes/entries';
import {
    classTotalLevel,
    hitDiceLabel,
} from '@/systems/d20/rules/classes/derive';
import { classesById } from '@/systems/d20/rules/classes/lookup';
import type {
    CharacterClassEntry,
    GameClassData,
} from '@/systems/d20/types/classes';

interface CharacterClassesFieldProps {
    value: CharacterClassEntry[];
    classes: GameClassData[];
    onChange: (entries: CharacterClassEntry[]) => void;
}

export function CharacterClassesField({
    value,
    classes,
    onChange,
}: CharacterClassesFieldProps) {
    const t = useTranslations('characters.form.classes');

    const tg = useTranslations('gameTerms');

    const resolved = resolveClassEntries(value, classesById(classes));

    const free = classes.find((c) => !value.some((e) => e.classId === c.id));

    const patch = (index: number, change: Partial<CharacterClassEntry>) =>
        onChange(value.map((e, i) => (i === index ? { ...e, ...change } : e)));

    const hint = resolved.find((e) => e.class)?.class?.skillChoices;

    return (
        <div className="space-y-3">
            {resolved.length > 0 && (
                <div
                    aria-hidden="true"
                    className="grid grid-cols-[1fr_1fr_4.5rem_2.5rem_auto] gap-2 text-xs text-muted-foreground"
                >
                    <span>{t('class')}</span>
                    <span>{t('subclass')}</span>
                    <span>{t('level')}</span>
                    <span />
                    <span className="w-9" />
                </div>
            )}
            {resolved.map((entry, i) => (
                <ClassEntryRow
                    key={i}
                    index={i}
                    entry={entry}
                    options={classes.filter(
                        (c) =>
                            c.id === entry.classId ||
                            !value.some((e) => e.classId === c.id)
                    )}
                    onPatch={(change) => patch(i, change)}
                    onRemove={() => onChange(value.filter((_, j) => j !== i))}
                />
            ))}
            <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!free}
                onClick={() =>
                    free && onChange([...value, { classId: free.id, level: 1 }])
                }
            >
                {t('add')}
            </Button>
            {value.length > 0 && (
                <div className="space-y-0.5 text-sm text-muted-foreground">
                    <p>{t('totalLevel', { level: classTotalLevel(value) })}</p>
                    <p>{t('hitDice', { dice: hitDiceLabel(resolved) })}</p>
                    {hint && hint.count > 0 && (
                        <p>
                            {hint.from.length > 0
                                ? t('skillChoice', {
                                      count: hint.count,
                                      from: hint.from
                                          .map((id) =>
                                              tg(`dndSkills.${id as SkillKey}`)
                                          )
                                          .join(', '),
                                  })
                                : t('skillChoiceAny', { count: hint.count })}
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}
