'use client';

import { useTranslations } from 'next-intl';
import { Minus, Plus } from 'lucide-react';

import { CharacterClassesField } from '@/systems/d20/ui/hero/class-field/CharacterClassesField';
import { HudButton, HudIconButton, HudSegmented } from '@/components/hud';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { LabeledInput } from '@/components/ui/labeled-input';
import { SelectField } from '@/components/ui/select-field';
import {
    CharacterType,
    type CharacterTypeValue,
} from '@/lib/constants/characters';
import { MAX_CLASS_LEVEL } from '@/lib/constants/classes';
import { useClassEntriesField } from '@/systems/d20/hooks/hero';
import type { CharacterFormBindings } from '@/lib/utils/characters/form/bindings';
import { clamp } from '@/lib/utils/common/clamp';
import type { CharacterClassEntry, GameClassData } from '@/types/classes';

const MAX_FREE_LEVEL = 30;

interface QuizRoleFieldsProps {
    basicInfo: CharacterFormBindings['basicInfo'];
    classMode?: {
        classes: GameClassData[];
        byId: Record<string, GameClassData>;
    };
    /** Systems without progression have neither a level nor a subclass */
    progression: boolean;
    freeSubclass: boolean;
}

export function QuizRoleFields({
    basicInfo,
    classMode,
    progression,
    freeSubclass,
}: QuizRoleFieldsProps) {
    const t = useTranslations('characters.form.basic');

    const tc = useTranslations('characters.form.classes');

    const tq = useTranslations('characterQuiz.level');

    const { data, set } = basicInfo;

    const setClasses = useClassEntriesField(basicInfo, classMode?.byId);

    const entries = data.classes ?? [];

    const entry: CharacterClassEntry | undefined = entries[0];

    const cls = entry && classMode?.byId[entry.classId];

    const level = (classMode ? entry?.level : data.level) || 1;

    const maxLevel = classMode ? MAX_CLASS_LEVEL : MAX_FREE_LEVEL;

    const opensAt = cls?.subclassLevel ?? null;

    const subclassOpen = opensAt !== null && level >= opensAt;

    const setLevel = (raw: number) => {
        const next = clamp(raw, 1, maxLevel);

        if (!classMode) return set('level', next);

        if (!entry) return;

        setClasses([
            {
                ...entry,
                level: next,
                ...(opensAt !== null &&
                    next < opensAt && { subclassId: null }),
            },
        ]);
    };

    const free = classMode?.classes.find(
        (c) => !entries.some((e) => e.classId === c.id)
    );

    const levelLocked = !!classMode && !entry;

    return (
        <div className="quiz-role">
            <HudSegmented
                id="type"
                label={t('type')}
                value={data.type}
                onValueChange={(v) => set('type', v as CharacterTypeValue)}
                options={[
                    { value: CharacterType.PLAYER, label: t('typePlayer') },
                    { value: CharacterType.NPC_HERO, label: t('typeNpcHero') },
                ]}
            />
            {progression && classMode && entries.length > 1 && (
                <div className="quiz-classes">
                    <CharacterClassesField
                        value={entries}
                        classes={classMode.classes}
                        onChange={setClasses}
                    />
                </div>
            )}
            {progression && entries.length < 2 && (
                <div className="quiz-role-row">
                    <div className="quiz-level">
                        <HudIconButton
                            size="md"
                            aria-label={tq('down')}
                            disabled={levelLocked || level <= 1}
                            onClick={() => setLevel(level - 1)}
                        >
                            <Minus className="size-4" aria-hidden />
                        </HudIconButton>
                        <BoundedNumberInput
                            aria-label={t('level')}
                            value={level}
                            min={1}
                            max={maxLevel}
                            disabled={levelLocked}
                            onCommit={setLevel}
                        />
                        <HudIconButton
                            size="md"
                            aria-label={tq('up')}
                            disabled={levelLocked || level >= maxLevel}
                            onClick={() => setLevel(level + 1)}
                        >
                            <Plus className="size-4" aria-hidden />
                        </HudIconButton>
                        <span>{t('level')}</span>
                    </div>
                    {classMode && (
                        <SelectField
                            aria-label={tc('subclass')}
                            value={entry?.subclassId ?? ''}
                            onValueChange={(id) =>
                                entry &&
                                setClasses([
                                    { ...entry, subclassId: id || null },
                                ])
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
                                    : tc('noSubclass')
                            }
                            className="min-w-0 flex-1 basis-40"
                        />
                    )}
                    {!classMode && freeSubclass && (
                        <LabeledInput
                            id="subclass"
                            label={t('subclass')}
                            value={data.subclass || ''}
                            onChange={(e) => set('subclass', e.target.value)}
                            placeholder={t('subclassPlaceholder')}
                            containerClassName="min-w-0 flex-1"
                            className="w-full"
                        />
                    )}
                    {classMode && entry && free && (
                        <HudButton
                            className="quiz-btn"
                            onClick={() =>
                                setClasses([
                                    ...entries,
                                    { classId: free.id, level: 1 },
                                ])
                            }
                        >
                            <Plus aria-hidden />
                            {tc('add')}
                        </HudButton>
                    )}
                </div>
            )}
        </div>
    );
}
