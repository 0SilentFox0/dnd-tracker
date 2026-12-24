import { useTranslations } from 'next-intl';

import { SlotButton } from './SlotButton';

import type { NodeState } from '@/systems/skilltrees/rules/progression';
import type { CharacterProgressionDto } from '@/systems/skilltrees/rules/progression/dto';

export function UltimateRow({
    state,
    dto,
    onSelect,
}: {
    state: NodeState;
    dto: CharacterProgressionDto;
    onSelect: (state: NodeState) => void;
}) {
    const t = useTranslations('skillTree.cells');

    const skill = state.nodeId ? dto.skills[state.nodeId] : undefined;

    return (
        <div
            role="group"
            aria-label={t('ultimate')}
            className="flex items-center gap-2 px-3 py-2 sm:px-4"
        >
            <div className="metal-mithril flex w-14 shrink-0 flex-col items-center gap-1">
                <span className="hud-sc text-xs text-[var(--m2)]">
                    {t('ultimate')}
                </span>
            </div>
            <span aria-hidden className="hidden text-hud-muted sm:inline">
                ▸
            </span>
            <SlotButton
                state={state}
                label={skill?.name ?? t('ultimate')}
                icon={skill?.icon ?? null}
                onSelect={() => onSelect(state)}
            />
        </div>
    );
}
