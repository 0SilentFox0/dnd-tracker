'use client';

import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { QuizLevelField } from '@/components/characters/quiz/extras/QuizLevelField';
import { HudButton } from '@/components/hud';
import type { HeroClassFieldProps } from '@/components/systems/types';
import { SelectField } from '@/components/ui/select-field';
import { MAX_CLASS_LEVEL } from '@/lib/constants/characters/classes';
import { useClassEntriesField } from '@/systems/d20/hooks/hero';
import {
    d20ClassMode,
    d20StoredEntries,
} from '@/systems/d20/rules/classes/entries';
import { CharacterClassesField } from '@/systems/d20/ui/hero/class-field/CharacterClassesField';

/** Level and subclass of the picked class; several classes get the rows of the character form */
export function QuizClassRows({ basicInfo, ...props }: HeroClassFieldProps) {
    const classMode = d20ClassMode(props.classMode);

    const t = useTranslations('characters.form.classes');

    const tq = useTranslations('characterQuiz.level');

    const setClasses = useClassEntriesField(basicInfo, classMode.byId);

    const entries = d20StoredEntries(basicInfo.data.classes ?? []);

    if (entries.length > 1)
        return (
            <div className="quiz-classes">
                <CharacterClassesField
                    value={entries}
                    classes={classMode.classes}
                    onChange={setClasses}
                />
            </div>
        );

    const entry = entries.at(0);

    const cls = entry && classMode.byId[entry.classId];

    const level = entry?.level || 1;

    const opensAt = cls?.subclassLevel ?? null;

    const subclassOpen = opensAt !== null && level >= opensAt;

    const setLevel = (next: number) =>
        entry &&
        setClasses([
            {
                ...entry,
                level: next,
                ...(opensAt !== null && next < opensAt && { subclassId: null }),
            },
        ]);

    const free = classMode.classes.find((c) => c.id !== entry?.classId);

    return (
        <div className="quiz-role-row">
            <QuizLevelField
                value={level}
                max={MAX_CLASS_LEVEL}
                disabled={!entry}
                onChange={setLevel}
            />
            <SelectField
                aria-label={t('subclass')}
                value={entry?.subclassId ?? ''}
                onValueChange={(id) =>
                    entry && setClasses([{ ...entry, subclassId: id || null }])
                }
                disabled={!subclassOpen}
                options={(cls?.subclasses ?? []).map((s) => ({
                    value: s.id,
                    label: s.name,
                }))}
                allowNone
                noneLabel={
                    !subclassOpen && opensAt !== null
                        ? tq('subclassFrom', { level: opensAt })
                        : t('noSubclass')
                }
                className="min-w-0 flex-1 basis-40"
            />
            {entry && free && (
                <HudButton
                    className="quiz-btn"
                    onClick={() =>
                        setClasses([entry, { classId: free.id, level: 1 }])
                    }
                >
                    <Plus aria-hidden />
                    {t('add')}
                </HudButton>
            )}
        </div>
    );
}
