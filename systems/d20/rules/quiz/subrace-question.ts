import { subraceOptions } from '@/systems/d20/rules/choices/sources/subrace-options';
import type { CharacterFormData } from '@/types/characters';
import type { QuizQuestion } from '@/types/characters/quiz';
import type { Race } from '@/types/content/races';

export const subraceQuestions = (
    race?: Race
): QuizQuestion<CharacterFormData>[] =>
    subraceOptions(race).length > 0
        ? [
              {
                  id: 'subrace',
                  kind: 'custom',
                  extra: true,
                  isFilled: (v) => !!v.basicInfo.subrace,
              },
          ]
        : [];
