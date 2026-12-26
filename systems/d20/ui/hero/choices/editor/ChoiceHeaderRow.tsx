'use client';

import { Trash2 } from 'lucide-react';

import { HUD_SELECT_TRIGGER_CLASS } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { MAX_CLASS_LEVEL } from '@/lib/constants/characters/classes';
import { useTranslator } from '@/lib/hooks/systems-kit';
import type { Choice, ChoiceKind, ChoiceOwner } from '@/systems/d20/types/choices';

interface ChoiceHeaderRowProps {
    index: number;
    choice: Choice;
    owner: ChoiceOwner;
    kinds: readonly ChoiceKind[];
    actions: {
        onPatch: (patch: Partial<Choice>) => void;
        onSwitchKind: (kind: ChoiceKind) => void;
        onRemove: () => void;
    };
}

export function ChoiceHeaderRow({
    index,
    choice,
    owner,
    kinds,
    actions,
}: ChoiceHeaderRowProps) {
    const t = useTranslator('choices');

    return (
        <div className="space-y-1">
            <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-40 flex-1 space-y-1">
                    <Label htmlFor={`choice-${index}-label`}>
                        {t('header.name')}
                    </Label>
                    <Input
                        id={`choice-${index}-label`}
                        value={choice.label}
                        onChange={(e) =>
                            actions.onPatch({ label: e.target.value })
                        }
                    />
                </div>
                <div className="space-y-1">
                    <Label htmlFor={`choice-${index}-kind`}>
                        {t('header.kind')}
                    </Label>
                    <SelectField
                        id={`choice-${index}-kind`}
                        triggerClassName={`${HUD_SELECT_TRIGGER_CLASS} w-auto`}
                        value={choice.kind}
                        onValueChange={(k) =>
                            actions.onSwitchKind(k as ChoiceKind)
                        }
                        options={kinds.map((k) => ({
                            value: k,
                            label: t(`kinds.${k}`),
                        }))}
                    />
                </div>
                {owner !== 'feat' && (
                    <div className="w-24 space-y-1">
                        <Label htmlFor={`choice-${index}-level`}>
                            {t('header.level')}
                        </Label>
                        <NumberInput
                            id={`choice-${index}-level`}
                            min={1}
                            max={MAX_CLASS_LEVEL}
                            emptyValue={1}
                            value={choice.level}
                            onChange={(level) => actions.onPatch({ level })}
                        />
                    </div>
                )}
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={t('header.remove', { label: choice.label })}
                    onClick={actions.onRemove}
                >
                    <Trash2 className="h-4 w-4" />
                </Button>
            </div>
            <p className="text-xs text-hud-muted">
                {t(`kindHints.${choice.kind}`)}
            </p>
        </div>
    );
}
