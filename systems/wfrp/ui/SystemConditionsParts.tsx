'use client';

import { useTranslations } from 'next-intl';

import { OptionButton } from '@/components/hud/OptionButton';
import type { SystemConditionsDialogProps } from '@/components/systems/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { CONDITION_LIMITS } from '@/lib/constants/battle';
import { dynamicTextRef } from '@/lib/i18n/text-ref';
import { useText } from '@/lib/i18n/use-text';
import { useMalignantToggle } from '@/systems/wfrp/hooks/magic/useMalignantToggle';
import { useMountedSwitch } from '@/systems/wfrp/hooks/useMountedSwitch';
import { WFRP_CONDITIONS } from '@/systems/wfrp/rules/conditions';
import { wfrpIcon } from '@/systems/wfrp/ui/icons';
import type { BattleParticipant } from '@/types/battle';

const NO_MOUNT = '__none';

function ConditionGlyph({ name }: { name: string }) {
    const Icon = wfrpIcon('conditions', name);

    return Icon ? <Icon size={18} /> : null;
}

function useConditionText() {
    const text = useText();

    return (key: string, field: 'label' | 'description') =>
        text(dynamicTextRef(`battleWfrp.conditions.${key}.${field}`));
}

export function CurrentConditions({
    current,
    participantId,
    isPending,
    onSubmit,
}: {
    current: ReturnType<typeof WFRP_CONDITIONS.list>;
    participantId: string;
    isPending: boolean;
    onSubmit: SystemConditionsDialogProps['onSubmit'];
}) {
    const t = useTranslations('battleWfrp.ui.dialog');

    const tCondition = useConditionText();

    return (
        <div className="space-y-1 pb-2">
            <div className="text-xs text-[var(--hud-muted)]">
                {t('current')}
            </div>
            {current.length === 0 && <div className="text-sm">{t('none')}</div>}
            {current.map(({ key, level }) => (
                <div
                    key={key}
                    className="flex items-center justify-between gap-2 text-sm"
                >
                    <span>
                        {tCondition(key, 'label')}
                        {level > 1 ? ` ×${level}` : ''}
                    </span>
                    <span className="flex gap-1">
                        {level > 1 && (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isPending}
                                onClick={() =>
                                    onSubmit({
                                        action: 'remove',
                                        participantId,
                                        condition: key,
                                        all: false,
                                    })
                                }
                            >
                                {t('reduce')}
                            </Button>
                        )}
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() =>
                                onSubmit({
                                    action: 'remove',
                                    participantId,
                                    condition: key,
                                    all: true,
                                })
                            }
                        >
                            {t('remove')}
                        </Button>
                    </span>
                </div>
            ))}
        </div>
    );
}

export function ConditionPicker({
    selected,
    onSelect,
}: {
    selected: string;
    onSelect(key: string): void;
}) {
    const t = useTranslations('battleWfrp.ui.dialog');

    const tCondition = useConditionText();

    return (
        <div
            className="grid grid-cols-1 gap-1 sm:grid-cols-2"
            role="radiogroup"
            aria-label={t('title')}
        >
            {WFRP_CONDITIONS.catalog.map(({ key }) => (
                <OptionButton
                    key={key}
                    role="radio"
                    checked={selected === key}
                    onClick={() => onSelect(key)}
                    text={{
                        title: (
                            <span className="flex items-center gap-1.5">
                                <ConditionGlyph name={key} />
                                {tCondition(key, 'label')}
                            </span>
                        ),
                        note: tCondition(key, 'description'),
                    }}
                />
            ))}
        </div>
    );
}

export function MalignantToggle({
    participant,
}: {
    participant: BattleParticipant;
}) {
    const tMagic = useTranslations('wfrpMagic.ui.malignant');

    const malignant = useMalignantToggle(participant);

    return (
        <>
            {malignant.available && (
                <div className="pb-2">
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-pressed={malignant.on}
                        disabled={malignant.isPending}
                        onClick={malignant.toggle}
                    >
                        {tMagic(malignant.on ? 'off' : 'on')}
                    </Button>
                </div>
            )}
        </>
    );
}

export function MountSelect({
    participant,
}: {
    participant: BattleParticipant;
}) {
    const tMount = useTranslations('battleWfrp.ui.mounted');

    const mounted = useMountedSwitch(participant);

    return (
        <>
            {mounted.available && mounted.mounts.length > 0 && (
                <div className="space-y-1 pb-2">
                    <Label htmlFor="wfrp-mounted">{tMount('label')}</Label>
                    <SelectField
                        id="wfrp-mounted"
                        value={mounted.mountId || NO_MOUNT}
                        disabled={mounted.isPending}
                        onValueChange={(v) =>
                            mounted.set(v === NO_MOUNT ? undefined : v)
                        }
                        options={[
                            { value: NO_MOUNT, label: tMount('none') },
                            ...mounted.mounts.map((m) => ({
                                value: m.id,
                                label: m.name,
                            })),
                        ]}
                        triggerClassName="w-full"
                    />
                </div>
            )}
        </>
    );
}

export function ConditionFields({
    rounds,
    levels,
}: {
    rounds: { value: string; set(v: string): void } | null;
    levels: { value: string; set(v: string): void; max: number } | null;
}) {
    const t = useTranslations('battleWfrp.ui.dialog');

    return (
        <div className="grid grid-cols-2 gap-3">
            {rounds && (
                <div className="space-y-1">
                    <Label htmlFor="wfrp-condition-rounds">{t('rounds')}</Label>
                    <Input
                        id="wfrp-condition-rounds"
                        type="number"
                        min={1}
                        max={CONDITION_LIMITS.rounds}
                        placeholder={t('permanent')}
                        value={rounds.value}
                        onChange={(e) => rounds.set(e.target.value)}
                    />
                </div>
            )}
            {levels && (
                <div className="space-y-1">
                    <Label htmlFor="wfrp-condition-levels">{t('level')}</Label>
                    <Input
                        id="wfrp-condition-levels"
                        type="number"
                        min={1}
                        max={levels.max}
                        value={levels.value}
                        onChange={(e) => levels.set(e.target.value)}
                    />
                </div>
            )}
        </div>
    );
}
