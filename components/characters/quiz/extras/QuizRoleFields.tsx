'use client';

import type { ComponentType, ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { QuizLevelField } from './QuizLevelField';

import { HudSegmented } from '@/components/hud';
import type { ClassPathFieldProps } from '@/components/systems/types';
import {
    CharacterType,
    type CharacterTypeValue,
} from '@/lib/constants/characters';
import type { CharacterFormBindings } from '@/lib/utils/characters/form/bindings';

const MAX_FREE_LEVEL = 30;

interface QuizRoleFieldsProps {
    basicInfo: CharacterFormBindings['basicInfo'];
    /** Systems without progression have neither a level nor a class path */
    progression: boolean;
    PathField?: ComponentType<ClassPathFieldProps>;
    /** Replaces the free level and the path field */
    children?: ReactNode;
}

export function QuizRoleFields({
    basicInfo,
    progression,
    PathField,
    children,
}: QuizRoleFieldsProps) {
    const t = useTranslations('characters.form.basic');

    const { data, set } = basicInfo;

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
                        {PathField && (
                            <PathField
                                basicInfo={basicInfo}
                                containerClassName="min-w-0 flex-1"
                            />
                        )}
                    </div>
                ))}
        </div>
    );
}
