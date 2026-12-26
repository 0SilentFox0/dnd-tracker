'use client';

import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { useErrorsUnder } from './editor-context';
import { FieldErrors } from './FieldErrors';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Ability } from '@/lib/utils/abilities/schema';

export function AbilityNameRow({
    ability,
    path,
    actions,
}: {
    ability: Ability;
    path: string;
    actions: { onChange: (a: Ability) => void; onRemove?: () => void };
}) {
    const t = useTranslations('abilities.panel');

    const errors = useErrorsUnder(`${path}.name`);

    return (
        <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1 space-y-1">
                <Label
                    htmlFor={`${path}.name`}
                    className="text-xs text-muted-foreground"
                >
                    {t('name')}
                </Label>
                <Input
                    id={`${path}.name`}
                    value={ability.name}
                    onChange={(e) =>
                        actions.onChange({ ...ability, name: e.target.value })
                    }
                />
                <FieldErrors
                    errors={errors}
                    testId={`field-errors-${path}.name`}
                />
            </div>
            {actions.onRemove && (
                <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="mt-5 text-hud-danger"
                    aria-label={t('delete', { name: ability.name })}
                    onClick={actions.onRemove}
                >
                    <X className="h-4 w-4" />
                </Button>
            )}
        </div>
    );
}
