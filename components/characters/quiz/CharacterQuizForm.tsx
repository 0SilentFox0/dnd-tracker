'use client';

import { DmQuizView } from './DmQuizView';

import type { CharacterTypeValue } from '@/lib/constants/characters';
import { useDmQuiz } from '@/lib/hooks/characters';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';

interface CharacterQuizFormProps {
    campaignId: string;
    characterType: CharacterTypeValue;
    system: SystemSelection;
}

/** Creation quiz of a system without its own `DraftForm` */
export function CharacterQuizForm(props: CharacterQuizFormProps) {
    return <DmQuizView dm={useDmQuiz(props)} />;
}
