import { isFrenzied } from '@/systems/wfrppsychology/rules/frenzy';

import { textRef } from '@/lib/utils/battle/kit';
import type { BattleParticipant } from '@/types/battle';
import {
    psychologyState,
    withPsychologyState,
} from '@/systems/wfrppsychology/rules/state';

export const isAfraid = (p: BattleParticipant): boolean =>
    !isFrenzied(p) && Object.keys(psychologyState(p).fear ?? {}).length > 0;

export const isAfraidOf = (p: BattleParticipant, sourceId: string): boolean =>
    !isFrenzied(p) && psychologyState(p).fear?.[sourceId] !== undefined;

export const cleanseFear = (p: BattleParticipant) =>
    psychologyState(p).fear
        ? {
              participant: withPsychologyState(p, { fear: undefined }),
              messages: [
                  textRef('wfrpPsychology.log.fearCleansed', {
                      target: p.basicInfo.name,
                  }),
              ],
          }
        : null;
