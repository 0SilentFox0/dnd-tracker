'use client';

import { type ComponentType, useState } from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { AudioAction } from './actions/AudioAction';
import { BackgroundAction } from './actions/BackgroundAction';
import { MessageAction } from './actions/MessageAction';
import { MotionAction } from './actions/MotionAction';
import { RevealReserveAction } from './actions/RevealReserveAction';
import { TerrainAction } from './actions/TerrainAction';
import type { ActionFormProps } from './actions/types';
import { WeatherAction } from './actions/WeatherAction';

import { HudIconButton } from '@/components/hud';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { PLAN_LIMITS } from '@/lib/constants/battle-plan';
import type { PlanRoster } from '@/lib/hooks/battles';
import type { PlanAction } from '@/types/battle-plan';

type ActionType = PlanAction['type'];

const DEFAULTS: { [K in ActionType]: Extract<PlanAction, { type: K }> } = {
    revealReserve: { type: 'revealReserve', participantIds: [] },
    background: { type: 'background', url: '' },
    motion: { type: 'motion', motion: null },
    weather: { type: 'weather', weather: null },
    terrain: { type: 'terrain', cells: [], kind: 'wall' },
    audio: { type: 'audio', trackId: null },
    message: { type: 'message', text: '', audience: 'dm' },
};

const FORMS: {
    [K in ActionType]: ComponentType<ActionFormProps<K>>;
} = {
    revealReserve: RevealReserveAction,
    background: BackgroundAction,
    motion: MotionAction,
    weather: WeatherAction,
    terrain: TerrainAction,
    audio: AudioAction,
    message: MessageAction,
};

const TYPES = Object.keys(DEFAULTS) as ActionType[];

interface PlanActionsFieldProps {
    value: PlanAction[];
    roster: PlanRoster;
    campaignId: string;
    /** Server issue paths relative to the trigger, e.g. `actions.0.participantIds.1` */
    issues: string[];
    onChange: (actions: PlanAction[]) => void;
    addToReserve?: () => void;
    storedRefs?: ReadonlySet<string>;
}

export function PlanActionsField({
    value,
    roster,
    campaignId,
    issues,
    onChange,
    addToReserve,
    storedRefs,
}: PlanActionsFieldProps) {
    const t = useTranslations('battlePlan');

    const options = TYPES.map((type) => ({
        value: type,
        label: t(`actionType.${type}`),
    }));

    const [keys, setKeys] = useState(() => value.map(() => crypto.randomUUID()));

    if (keys.length !== value.length)
        setKeys(value.map((_, i) => keys[i] ?? crypto.randomUUID()));

    const remove = (i: number) => {
        setKeys(keys.filter((_, k) => k !== i));
        onChange(value.filter((_, k) => k !== i));
    };

    const replace = (i: number, action: PlanAction) =>
        onChange(value.map((a, k) => (k === i ? action : a)));

    return (
        <div className="grid gap-3">
            <Label>{t('editor.actions')}</Label>
            {value.map((action, i) => {
                const Form = FORMS[action.type] as ComponentType<
                    ActionFormProps<ActionType>
                >;

                const own = issues
                    .filter((p) => p.startsWith(`actions.${i}.`))
                    .map((p) => p.slice(`actions.${i}.`.length));

                return (
                    <div
                        key={keys[i]}
                        data-testid="plan-action"
                        className="ds-inset grid gap-2 rounded-lg p-2"
                    >
                        <div className="flex items-center gap-2">
                            <div className="min-w-0 flex-1">
                                <SelectField
                                    aria-label={t('editor.actions')}
                                    value={action.type}
                                    options={options}
                                    onValueChange={(type) =>
                                        replace(i, DEFAULTS[type as ActionType])
                                    }
                                />
                            </div>
                            <HudIconButton
                                type="button"
                                tone="muted"
                                aria-label={t('editor.delete')}
                                disabled={value.length <= 1}
                                onClick={() => remove(i)}
                            >
                                <X className="size-4" />
                            </HudIconButton>
                        </div>
                        <Form
                            action={action}
                            roster={roster}
                            campaignId={campaignId}
                            issues={own}
                            onChange={(next) => replace(i, next)}
                            addToReserve={addToReserve}
                            storedRefs={storedRefs}
                        />
                    </div>
                );
            })}
            {value.length < PLAN_LIMITS.actions ? (
                <SelectField
                    aria-label={t('editor.addAction')}
                    value=""
                    placeholder={t('editor.addAction')}
                    options={options}
                    onValueChange={(type) =>
                        onChange([...value, DEFAULTS[type as ActionType]])
                    }
                />
            ) : (
                <p className="text-sm text-hud-muted">{t('editor.limit')}</p>
            )}
        </div>
    );
}
