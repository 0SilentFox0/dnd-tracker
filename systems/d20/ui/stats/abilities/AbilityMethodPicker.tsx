import { useTranslations } from 'next-intl';

import { AbilityScoreCell } from './AbilityScoreCell';

import { HudChipTabs } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { useEscape } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import type { AbilityMethodModel } from '@/systems/d20/hooks/hero/useAbilityMethod';
import {
    type AbilityMethod,
    type AbilityScores,
    POINT_BUY_BUDGET,
    STANDARD_ARRAY,
} from '@/systems/d20/rules/hero/ability-methods';

interface RevealView {
    rolling: boolean;
    settled: ReadonlySet<string>;
    display: Partial<Record<string, string | number>>;
    skip?: () => void;
}

interface AbilityMethodPickerProps {
    scores: AbilityScores;
    model: AbilityMethodModel;
    reveal?: RevealView;
    showCells?: boolean;
}

const IDLE: RevealView = { rolling: false, settled: new Set(), display: {} };

function MethodStatus({
    model: { method, rolls, roll, rollLocked, status },
    totals,
}: {
    model: AbilityMethodModel;
    totals?: readonly number[];
}) {
    const t = useTranslations('characters.draft.scores');

    return (
        <div data-slot="method-status" className="empty:hidden">
            {method === 'pointBuy' && (
                <p
                    data-invalid={!status.valid || undefined}
                    className={cn(
                        'text-sm tabular-nums',
                        status.valid ? 'text-hud-muted' : 'text-hud-danger'
                    )}
                >
                    {t('spent', {
                        spent: status.spent ?? 0,
                        budget: POINT_BUY_BUDGET,
                    })}
                </p>
            )}
            {method === 'standard' && !status.valid && (
                <p data-invalid className="text-sm text-hud-danger">
                    {t('uniqueArray')}
                </p>
            )}
            {method === 'rolled' && (
                <div className="flex flex-wrap items-center gap-3">
                    {!rollLocked && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={roll}
                        >
                            {rolls ? t('rerolled') : t('roll')}
                        </Button>
                    )}
                    {totals && (
                        <span className="text-sm text-hud-muted tabular-nums">
                            {totals.join(' · ')}
                        </span>
                    )}
                </div>
            )}
        </div>
    );
}

export function AbilityMethodPicker({
    scores,
    model,
    reveal = IDLE,
    showCells = true,
}: AbilityMethodPickerProps) {
    const t = useTranslations('characters.draft.scores');

    const { method, setMethod, setScore, rolls } = model;

    const methods: Array<{ key: AbilityMethod; label: string }> = [
        { key: 'standard', label: t('standard') },
        { key: 'pointBuy', label: t('pointBuy', { budget: POINT_BUY_BUDGET }) },
        { key: 'rolled', label: t('rolled') },
    ];

    useEscape(reveal.rolling && !!reveal.skip, () => reveal.skip?.());

    const rolledOptions = [
        ...new Set(
            rolls
                ? rolls.map((r) => r.total)
                : ABILITY_KEYS.map((k) => scores[k])
        ),
    ].sort((a, b) => b - a);

    const options =
        method === 'standard'
            ? STANDARD_ARRAY
            : method === 'rolled'
              ? rolledOptions
              : undefined;

    return (
        <div data-slot="ability-picker" className="flex flex-col gap-3">
            <HudChipTabs
                ariaLabel={t('method')}
                items={methods.map((m) => ({
                    key: m.key,
                    label: (
                        <>
                            {m.label}
                            <span
                                data-slot="method-hint"
                                data-hint={t(`hint.${m.key}`)}
                            />
                        </>
                    ),
                    active: method === m.key,
                    onSelect: () => setMethod(m.key),
                }))}
            />

            <MethodStatus
                model={model}
                totals={showCells ? undefined : rolledOptions}
            />

            {showCells && (
                <div
                    data-slot="ability-grid"
                    className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-2"
                >
                    {ABILITY_KEYS.map((key) => {
                        const settled = reveal.settled.has(key);

                        return (
                            <AbilityScoreCell
                                key={key}
                                ability={key}
                                score={scores[key]}
                                onScore={(score) => setScore(key, score)}
                                options={options}
                                settled={settled}
                                spinning={
                                    reveal.rolling &&
                                    !settled &&
                                    key in reveal.display
                                        ? { face: reveal.display[key] }
                                        : undefined
                                }
                            />
                        );
                    })}
                </div>
            )}
        </div>
    );
}
