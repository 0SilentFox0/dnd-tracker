'use client';

import { useTranslations } from 'next-intl';
import { ArrowDown, Swords } from 'lucide-react';

import type { SceneTabProps, SectionTarget } from './types';

import { DiceRoller } from '@/components/dice/DiceRoller';
import { HudButton } from '@/components/hud';
import type { ScenarioPlay } from '@/lib/hooks/scenario';
import { battleAction, rowBattleState } from '@/lib/utils/scenario/play';
import type { ScenarioContent } from '@/types/scenario';

function battleTarget(
    content: ScenarioContent,
    play: ScenarioPlay,
    activeId: string | null
) {
    const section =
        content.sections.find((s) => s.id === activeId) ?? content.sections[0];

    for (const row of [play.currentRow, ...(section?.rows ?? [])]) {
        if (!row) continue;

        const state = rowBattleState(row, play.lookup);

        const action = battleAction(state);

        if (action !== 'none')
            return {
                row,
                action,
                called: state.kind === 'ready' && state.called,
            };
    }

    return null;
}

export function QuickActions({
    page,
    play,
    section,
}: Pick<SceneTabProps, 'page' | 'play'> & { section: SectionTarget }) {
    const t = useTranslations('scenarioDesk.panel');

    const tp = useTranslations('scenario.play');

    const td = useTranslations('common.dice');

    const target = battleTarget(page.content, play, section.activeId);

    const battleLabel =
        target?.action === 'call'
            ? target.called
                ? tp('callAgain')
                : tp('callToBattle')
            : tp('startBattle');

    return (
        <div className="sd-qa2">
            <HudButton
                type="button"
                className="sd-qa"
                disabled={!section.onNext}
                onClick={section.onNext}
            >
                <ArrowDown className="size-4" aria-hidden />
                <span>{t('next', { section: section.nextLabel ?? '—' })}</span>
                <kbd aria-hidden>J</kbd>
            </HudButton>
            <HudButton
                type="button"
                className="sd-qa"
                title={battleLabel}
                disabled={!target || play.pending}
                onClick={() => target && play.runBattle(target.row)}
            >
                <Swords className="size-4" aria-hidden />
                <span>{battleLabel}</span>
            </HudButton>
            <div className="sd-qa-roll">
                <DiceRoller triggerClassName="sd-qa" label={td('open')} overlay />
            </div>
        </div>
    );
}
