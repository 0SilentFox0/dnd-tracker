'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { QuizLevelField } from './QuizLevelField';

import { HudSegmented } from '@/components/hud';
import { LabeledInput } from '@/components/ui/labeled-input';
import {
    CharacterType,
    type CharacterTypeValue,
} from '@/lib/constants/characters';
import type { CharacterFormBindings } from '@/lib/utils/characters/form/bindings';

const MAX_FREE_LEVEL = 30;

interface QuizRoleFieldsProps {
    basicInfo: CharacterFormBindings['basicInfo'];
    /** Systems without progression have neither a level nor a subclass */
    progression: boolean;
    freeSubclass: boolean;
    /** Replaces the free level and subclass */
    children?: ReactNode;
}

export function QuizRoleFields({
    basicInfo: { data, set },
    progression,
    freeSubclass,
    children,
}: QuizRoleFieldsProps) {
    const t = useTranslations('characters.form.basic');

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
            {progression &&
                (children ?? (
                    <div className="quiz-role-row">
                        <QuizLevelField
                            value={data.level || 1}
                            max={MAX_FREE_LEVEL}
                            onChange={(level) => set('level', level)}
                        />
                        {freeSubclass && (
                            <LabeledInput
                                id="subclass"
                                label={t('subclass')}
                                value={data.subclass || ''}
                                onChange={(e) =>
                                    set('subclass', e.target.value)
                                }
                                placeholder={t('subclassPlaceholder')}
                                containerClassName="min-w-0 flex-1"
                                className="w-full"
                            />
                        )}
                    </div>
                ))}
        </div>
    );
}
