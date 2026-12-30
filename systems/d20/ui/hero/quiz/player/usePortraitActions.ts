import { useTranslations } from 'next-intl';
import { Dices, Sparkles } from 'lucide-react';

import type { PortraitAction } from '@/components/quiz/QuizPortraitDialog';
import type { PlayerQuizView } from '@/systems/d20/hooks/hero';

/** The buttons of the portrait dialog: a library portrait and, with AI, a drawn one */
export function usePortraitActions({
    form,
    generate,
    ai,
}: PlayerQuizView['draft']): PortraitAction[] {
    const t = useTranslations('characters.draft');

    const { values } = form;

    return [
        {
            id: 'random',
            label: t('otherPortrait'),
            icon: Dices,
            disabled: !generate.canPortrait,
            onClick: generate.portrait,
        },
        ...(ai.avatar.available
            ? [
                  {
                      id: 'ai',
                      label: t(
                          ai.avatar.isPending ? 'aiAvatarPending' : 'aiAvatar'
                      ),
                      icon: Sparkles,
                      disabled:
                          ai.avatar.isPending || !values.name || !values.race,
                      onClick: ai.avatar.run,
                  },
              ]
            : []),
    ];
}
