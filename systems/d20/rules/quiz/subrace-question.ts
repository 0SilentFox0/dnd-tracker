import { subraceOptions } from '@/systems/d20/rules/choices/subrace-options';
import type { CharacterFormData } from '@/types/characters';
import type { QuizQuestion } from '@/types/quiz';
import type { Race } from '@/types/races';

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
