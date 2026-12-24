'use client';

import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import { MAX_CLASS_LEVEL } from '@/lib/constants/classes';
import { resolveClassEntries } from '@/lib/utils/characters/class-entries';
import { clamp } from '@/lib/utils/common/clamp';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import {
    classTotalLevel,
    hitDiceLabel,
} from '@/systems/d20/rules/classes/derive';
import { classesById } from '@/systems/d20/rules/classes/lookup';
import type { CharacterClassEntry, GameClassData } from '@/types/classes';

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
            {resolved.map((entry, i) => {
                const cls = entry.class;

                const subclassOff =
                    !cls ||
                    cls.subclassLevel === null ||
                    entry.level < cls.subclassLevel;

                return (
                    <div key={i} className="space-y-1">
                        <div className="grid grid-cols-[1fr_1fr_4.5rem_2.5rem_auto] items-center gap-2">
                            <SelectField
                                aria-label={t('classN', { n: i + 1 })}
                                value={entry.classId}
                                onValueChange={(classId) =>
                                    classId &&
                                    classId !== entry.classId &&
                                    patch(i, { classId, subclassId: null })
                                }
                                placeholder={t('class')}
                                options={classes
                                    .filter(
                                        (c) =>
                                            c.id === entry.classId ||
                                            !value.some(
                                                (e) => e.classId === c.id
                                            )
                                    )
                                    .map((c) => ({
                                        value: c.id,
                                        label: c.name,
                                    }))}
                                triggerClassName="w-full"
                            />
                            <SelectField
                                aria-label={t('subclassN', { n: i + 1 })}
                                value={entry.subclassId ?? ''}
                                onValueChange={(subclassId) =>
                                    patch(i, { subclassId: subclassId || null })
                                }
                                placeholder={t('subclass')}
                                options={(cls?.subclasses ?? []).map((s) => ({
                                    value: s.id,
                                    label: s.name,
                                }))}
                                disabled={subclassOff}
                                allowNone
                                noneLabel={t('noSubclass')}
                                triggerClassName="w-full"
                            />
                            <Input
                                type="number"
                                min={1}
                                max={MAX_CLASS_LEVEL}
                                aria-label={t('levelN', { n: i + 1 })}
                                value={entry.level}
                                onChange={(e) =>
                                    patch(i, {
                                        level: clamp(parseInt(e.target.value) || 1, 1, MAX_CLASS_LEVEL),
                                    })
                                }
                            />
                            <span className="hud-sc text-center text-xs text-hud-muted">
                                {cls ? `d${cls.hitDie}` : ''}
                            </span>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={t('removeN', { n: i + 1 })}
                                onClick={() =>
                                    onChange(value.filter((_, j) => j !== i))
                                }
                            >
                                <X className="size-4" />
                            </Button>
                        </div>
                        {!cls && (
                            <p className="text-xs text-destructive">
                                {t('notFound')}
                            </p>
                        )}
                        {cls &&
                            cls.subclassLevel !== null &&
                            entry.level < cls.subclassLevel && (
                                <p className="text-xs text-muted-foreground">
                                    {t('fromLevelHint', {
                                        level: cls.subclassLevel,
                                    })}
                                </p>
                            )}
                    </div>
                );
            })}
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
