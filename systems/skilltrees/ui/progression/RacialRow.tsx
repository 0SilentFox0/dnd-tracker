import { useTranslations } from 'next-intl';

import { SlotButton } from './SlotButton';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import type { NodeState } from '@/systems/skilltrees/rules/progression';
import type { CharacterProgressionDto } from '@/systems/skilltrees/rules/progression/dto';
import type { TreeNodes } from '@/systems/skilltrees/rules/tree';
import {
    BRANCH_LEVELS,
    RACIAL_MIN_LEVEL,
} from '@/systems/skilltrees/rules/tree';

export function RacialRow({
    states,
    tree,
    dto,
    onSelect,
}: {
    states: NodeState[];
    tree: TreeNodes;
    dto: CharacterProgressionDto;
    onSelect: (state: NodeState) => void;
}) {
    const t = useTranslations('skillTree');

    return (
        <div
            role="group"
            aria-label={t('row.racialGroup', { race: dto.race })}
            className="flex items-center gap-2 border-b border-hud-bone/10 px-3 py-2 sm:px-4"
        >
            <div className="metal-iron flex w-14 shrink-0 flex-col items-center gap-1">
                <span className="branch-frame hud-sc text-lg">
                    {dto.raceIcon ? (
                        <OptimizedImage
                            src={dto.raceIcon}
                            alt=""
                            width={52}
                            height={52}
                            className="h-full w-full object-cover"
                            fallback={<span>{dto.race[0] ?? '?'}</span>}
                        />
                    ) : (
                        (dto.race[0] ?? '?')
                    )}
                </span>
                <span className="hud-sc text-xs text-[var(--m2)]">
                    {t('row.racial')}
                </span>
            </div>
            <span aria-hidden className="hidden text-hud-muted sm:inline">
                ▸
            </span>
            <div className="flex">
                {states.map((state, i) => {
                    const level = BRANCH_LEVELS[i];

                    const skillId = state.nodeId
                        ? tree.nodes.get(state.nodeId)?.skillId
                        : null;

                    const skill = skillId ? dto.skills[skillId] : undefined;

                    return (
                        <div key={level} className="flex flex-col items-center">
                            <SlotButton
                                state={state}
                                label={
                                    skill?.name ??
                                    t('node.tagRacial', {
                                        tier: t(`tiers.${level}`),
                                    })
                                }
                                icon={skill?.icon ?? null}
                                onSelect={() => onSelect(state)}
                            />
                            {state.reason === 'racialLevel' && (
                                <span className="text-xs text-hud-muted">
                                    {t('row.racialLevel', {
                                        level: RACIAL_MIN_LEVEL[level],
                                    })}
                                </span>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
