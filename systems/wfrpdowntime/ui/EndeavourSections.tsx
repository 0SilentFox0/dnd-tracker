'use client';

import { useTranslations } from 'next-intl';

import {
    EndeavourPicker,
    isEndeavourValid,
    type PickerSkill,
} from './EndeavourPicker';

import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { CANON_ENDEAVOURS_MAX } from '@/systems/wfrp/rules/downtime/constants';
import type { Endeavour } from '@/systems/wfrp/rules/downtime/types';

type Patient = { id: string; name: string };

type Training = { key: string; discount: number };

function TrainingCredit({ training }: { training?: Training }) {
    const t = useTranslations('wfrpDowntime');

    if (!training) return null;

    return (
        <p className="mt-2 text-sm text-hud-bone">
            {t('tab.trainingCredit', {
                key: training.key,
                discount: training.discount,
            })}
        </p>
    );
}

export function CanonEndeavourSection({
    slots,
    setSlots,
    patients,
    skills,
    pending,
    training,
    onSave,
}: {
    slots: Endeavour[];
    setSlots(next: Endeavour[]): void;
    patients: Patient[];
    skills: PickerSkill[];
    pending: boolean;
    training?: Training;
    onSave(): void;
}) {
    const t = useTranslations('wfrpDowntime');

    return (
        <HudSection title={t('tab.endeavourTitle')}>
            <p className="mb-2 text-xs text-hud-muted">
                {t('tab.endeavourLimit', {
                    count: slots.length,
                    max: CANON_ENDEAVOURS_MAX,
                })}
            </p>
            <div className="space-y-3">
                {slots.map((slot, i) => (
                    <div key={i} className="space-y-1">
                        <EndeavourPicker
                            canon
                            value={slot}
                            onChange={(e) =>
                                setSlots(slots.map((x, j) => (j === i ? e : x)))
                            }
                            patients={patients}
                            skills={skills}
                        />
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                                setSlots(slots.filter((_, j) => j !== i))
                            }
                        >
                            {t('tab.removeEndeavour')}
                        </Button>
                    </div>
                ))}
            </div>
            <div className="mt-2 flex gap-2">
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={slots.length >= CANON_ENDEAVOURS_MAX}
                    onClick={() =>
                        setSlots([...slots, { kind: 'rest', params: {} }])
                    }
                >
                    {t('tab.addEndeavour')}
                </Button>
                <Button
                    type="button"
                    size="sm"
                    disabled={pending || !slots.every(isEndeavourValid)}
                    onClick={onSave}
                >
                    {t('tab.save')}
                </Button>
            </div>
            <TrainingCredit training={training} />
        </HudSection>
    );
}

export function SingleEndeavourSection({
    endeavour,
    onChange,
    picker,
    pending,
    training,
    onSave,
    clear,
}: {
    endeavour?: Endeavour;
    onChange(next: Endeavour): void;
    picker: { patients: Patient[]; skills: PickerSkill[] };
    pending: boolean;
    training?: Training;
    onSave(): void;
    clear: { enabled: boolean; onClick(): void };
}) {
    const t = useTranslations('wfrpDowntime');

    return (
        <HudSection title={t('tab.endeavourTitle')}>
            <EndeavourPicker
                value={endeavour}
                onChange={onChange}
                patients={picker.patients}
                skills={picker.skills}
            />
            <div className="mt-2 flex gap-2">
                <Button
                    type="button"
                    size="sm"
                    disabled={pending || !isEndeavourValid(endeavour)}
                    onClick={onSave}
                >
                    {t('tab.save')}
                </Button>
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending || !clear.enabled}
                    onClick={clear.onClick}
                >
                    {t('tab.clear')}
                </Button>
            </div>
            <TrainingCredit training={training} />
        </HudSection>
    );
}
