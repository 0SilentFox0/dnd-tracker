'use client';

import { CharacterClassesField } from './CharacterClassesField';

import type { HeroClassFieldProps } from '@/components/systems/types';
import { useClassEntriesField } from '@/systems/d20/hooks/hero';
import { d20ClassMode } from '@/systems/d20/rules/classes/entries';

export function HeroClassField({ basicInfo, ...props }: HeroClassFieldProps) {
    const classMode = d20ClassMode(props.classMode);

    const setClasses = useClassEntriesField(basicInfo, classMode.byId);

    return (
        <CharacterClassesField
            value={basicInfo.data.classes ?? []}
            classes={classMode.classes}
            onChange={setClasses}
        />
    );
}
