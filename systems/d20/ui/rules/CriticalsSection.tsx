import { useTranslations } from 'next-intl';

import { NumberField } from '@/components/rules/NumberField';
import { RulesSection } from '@/components/rules/RulesSection';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { SwitchField } from '@/components/ui/switch-field';
import type { RulesFormState } from '@/lib/hooks/campaigns';
import { useText } from '@/lib/i18n/use-text';
import { cn } from '@/lib/utils';
import { dynamicTextRef } from '@/lib/utils/battle/kit';
import { toggleItem } from '@/lib/utils/common/collections';
import {
    CRITICAL_FAIL_EFFECTS,
    CRITICAL_SUCCESS_EFFECTS,
} from '@/systems/d20/rules/crit/attack-table';
import type { CriticalEffect } from '@/types/battle-crits';

type Criticals = RulesFormState['data']['criticals'];

const DOUBLE_DAMAGE_ID = CRITICAL_SUCCESS_EFFECTS.find(
    (e) => e.effect.type === 'double_damage'
)?.id;

interface EffectListProps {
    title: string;
    prefix: string;
    kind: 'success' | 'fail';
    effects: CriticalEffect[];
    disabled: string[];
    locked: boolean;
    onChange: (disabled: string[]) => void;
}

function EffectList({
    title,
    prefix,
    kind,
    effects,
    disabled,
    locked,
    onChange,
}: EffectListProps) {
    const text = useText();

    const toggle = (id: string) => onChange(toggleItem(disabled, id));

    const on = effects.filter((e) => !disabled.includes(String(e.id))).length;

    return (
        <section className="mt-7" aria-labelledby={`${prefix}-title`}>
            <div className="mb-2 flex items-baseline justify-between gap-3">
                <h3
                    id={`${prefix}-title`}
                    className="hud-book text-2xl font-medium text-hud-ink"
                >
                    {title}
                </h3>
                <span className="font-[family-name:var(--font-num)] text-sm text-hud-muted tabular-nums">
                    {`${on} / ${effects.length}`}
                </span>
            </div>
            <ul
                className={cn(
                    'grid gap-2 @lg:grid-cols-2 @5xl:grid-cols-3',
                    locked && 'opacity-60'
                )}
            >
                {effects.map((effect) => {
                    const id = String(effect.id);

                    const htmlId = `${prefix}-${id}`;

                    const checked = !disabled.includes(id);

                    const base = `battleTerms.crits.attack.${kind}.${effect.id}`;

                    return (
                        <li key={id}>
                            <Label
                                variant="plain"
                                htmlFor={htmlId}
                                className={cn(
                                    'flex h-full cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors',
                                    checked
                                        ? 'border-hud-accent/30 bg-hud-panel-2/40'
                                        : 'border-hud-edge',
                                    locked && 'cursor-not-allowed'
                                )}
                            >
                                <Checkbox
                                    id={htmlId}
                                    checked={checked}
                                    disabled={locked}
                                    onCheckedChange={() => toggle(id)}
                                    className="mt-0.5"
                                />
                                <span className="min-w-0">
                                    <span
                                        className={cn(
                                            'block text-lg leading-snug',
                                            checked
                                                ? 'text-hud-ink'
                                                : 'text-hud-muted'
                                        )}
                                    >
                                        {text(dynamicTextRef(`${base}.name`))}
                                    </span>
                                    <span className="block text-sm text-hud-muted">
                                        {text(
                                            dynamicTextRef(
                                                `${base}.description`
                                            )
                                        )}
                                    </span>
                                </span>
                            </Label>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

export function CriticalsSection({ form }: { form: RulesFormState }) {
    const t = useTranslations('rules');

    const text = useText();

    const c = form.data.criticals;

    const set = (patch: Partial<Criticals>) =>
        form.set('criticals', { ...c, ...patch });

    return (
        <>
            <RulesSection mechanic="criticals">
                <NumberField
                    label={t('sections.criticals.critOn')}
                    value={c.critOn}
                    range={[2, 20]}
                    onCommit={(critOn) => set({ critOn })}
                />
                <NumberField
                    label={t('sections.criticals.fumbleOn')}
                    value={c.fumbleOn}
                    range={[0, 5]}
                    description={t('sections.criticals.fumbleOnHint')}
                    onCommit={(fumbleOn) => set({ fumbleOn })}
                />
                <SwitchField
                    id="rules-crit-effects"
                    label={t('sections.criticals.effects')}
                    checked={c.effects}
                    onCheckedChange={(effects) => set({ effects })}
                    description={t('sections.criticals.effectsHint', {
                        name:
                            DOUBLE_DAMAGE_ID === undefined
                                ? ''
                                : text(
                                      dynamicTextRef(
                                          `battleTerms.crits.attack.success.${DOUBLE_DAMAGE_ID}.name`
                                      )
                                  ),
                    })}
                />
                <SwitchField
                    id="rules-crit-double-dice"
                    label={t('sections.criticals.doubleDice')}
                    checked={c.doubleDice}
                    onCheckedChange={(doubleDice) => set({ doubleDice })}
                    description={t('sections.criticals.doubleDiceHint')}
                />
            </RulesSection>
            <EffectList
                title={t('sections.criticals.successTitle')}
                prefix="rules-crit-success"
                kind="success"
                effects={CRITICAL_SUCCESS_EFFECTS}
                disabled={c.disabledSuccess}
                locked={!c.effects}
                onChange={(disabledSuccess) => set({ disabledSuccess })}
            />
            <EffectList
                title={t('sections.criticals.failTitle')}
                prefix="rules-crit-fail"
                kind="fail"
                effects={CRITICAL_FAIL_EFFECTS}
                disabled={c.disabledFail}
                locked={!c.effects}
                onChange={(disabledFail) => set({ disabledFail })}
            />
        </>
    );
}
