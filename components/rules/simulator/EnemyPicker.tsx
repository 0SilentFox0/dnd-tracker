'use client';

import { X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { SIM_LIMITS } from '@/lib/constants/battle/simulation';
import type {
    EnemySource,
    SimulationEnemies,
} from '@/lib/hooks/rules-simulation';
import { useTranslator } from '@/lib/i18n/react/use-translator';

const SOURCES = ['auto', 'battle', 'list'] as const;

export function EnemyPicker({ enemies }: { enemies: SimulationEnemies }) {
    const t = useTranslator('rulesSimulator');

    const { source, picks, total } = enemies;

    return (
        <div className="space-y-3 rounded-lg border border-hud-rule p-3">
            <div className="space-y-1">
                <Label htmlFor="sim-source">{t('picker.source')}</Label>
                <SelectField
                    id="sim-source"
                    value={source}
                    onValueChange={(v) => enemies.setSource(v as EnemySource)}
                    options={SOURCES.map((value) => ({
                        value,
                        label: t(`picker.${value}`),
                    }))}
                />
            </div>
            {source === 'battle' &&
                (enemies.battles.length > 0 ? (
                    <SelectField
                        aria-label={t('picker.battleLabel')}
                        placeholder={t('picker.battleLabel')}
                        value={enemies.battleId}
                        onValueChange={enemies.setBattleId}
                        options={enemies.battles.map((b) => ({
                            value: b.id,
                            label: b.name,
                        }))}
                    />
                ) : (
                    <p className="text-sm text-hud-muted">
                        {t('picker.noBattles')}
                    </p>
                ))}
            {source === 'list' && (
                <div className="space-y-2">
                    <SelectField
                        aria-label={t('picker.unit')}
                        placeholder={t('picker.unit')}
                        value=""
                        onValueChange={enemies.add}
                        options={enemies.units.map((u) => ({
                            value: u.id,
                            label: u.name,
                        }))}
                    />
                    <ul className="space-y-2">
                        {picks.map(({ unitId, name, quantity }) => (
                            <li
                                key={unitId}
                                className="flex items-center gap-2"
                            >
                                <span className="min-w-0 flex-1 truncate">
                                    {name}
                                </span>
                                <NumberInput
                                    aria-label={t('picker.quantity', { name })}
                                    className="w-20"
                                    min={1}
                                    max={SIM_LIMITS.enemies}
                                    value={quantity}
                                    emptyValue={1}
                                    onChange={(n) =>
                                        enemies.setQuantity(unitId, n)
                                    }
                                />
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={t('picker.remove', { name })}
                                    onClick={() => enemies.remove(unitId)}
                                >
                                    <X aria-hidden />
                                </Button>
                            </li>
                        ))}
                    </ul>
                    <p
                        className={
                            total > SIM_LIMITS.enemies
                                ? 'text-sm text-destructive'
                                : 'text-sm text-hud-muted'
                        }
                    >
                        {t('picker.total', { total, max: SIM_LIMITS.enemies })}
                    </p>
                </div>
            )}
        </div>
    );
}
