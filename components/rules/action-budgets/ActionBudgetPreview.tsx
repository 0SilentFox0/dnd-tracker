'use client';

import { useTranslations } from 'next-intl';

import '@/components/battle/hud/battle-hud.css';
import '@/components/hud/hud.css';
import type { TurnModel } from '@/components/battle/turn/action-tiles';
import { ActionGrid } from '@/components/battle/turn/ActionGrid';
import { DockPlate } from '@/components/battle/turn/dock/DockPlate';
import { useBudgetPreview } from '@/lib/hooks/mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';

const noop = () => {};

/** The battle's own turn panel on a sample hero and the draft rules */
export function ActionBudgetPreview({ rules }: { rules: Ruleset }) {
    const t = useTranslations('actionBudgets.preview');

    const { budgets, reaction, tiles, buy, newTurn } = useBudgetPreview(
        rules,
        t('hero')
    );

    const exhausted = Object.values(tiles).every((tile) => tile.blocked);

    const turn: TurnModel = {
        status: {
            actionUsed: tiles.attack.blocked,
            attackLeft: false,
            bonusAvailable: !tiles.bonus.blocked,
            bonusSpellReady: false,
            skipped: false,
            tiles,
        },
        strikeAndReturn: { available: false, run: noop },
        gateResult: undefined,
        phase: 'acting',
        actions: { endTurn: async () => {} },
    };

    return (
        <aside
            aria-label={t('title')}
            className="battle-hud space-y-3 rounded-lg p-3"
        >
            <h3 className="hud-book text-lg text-hud-ink">{t('title')}</h3>
            <p className="text-sm text-hud-muted">{t('hint')}</p>
            <DockPlate
                status={{
                    actionUsed: tiles.attack.blocked,
                    bonusAvailable: !tiles.bonus.blocked,
                    reactionAvailable: reaction,
                    exhausted,
                    budgets,
                }}
                economy={{ bonusAction: true, reaction: true }}
                compact={false}
                on={{ actions: noop, end: newTurn }}
            />
            <ActionGrid
                turn={turn}
                pending={false}
                available={{
                    magic: true,
                    bonus: true,
                    ability: true,
                    gear: true,
                    endTurn: false,
                }}
                actions={{
                    attack: () => buy('attack'),
                    magic: () => buy('magic'),
                    ability: () => buy('ability'),
                    bonus: () => buy('bonus'),
                    gear: () => buy('gear'),
                }}
            />
        </aside>
    );
}
