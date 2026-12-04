'use client';

import { useAbilityEditor } from '@/components/abilities/editor/editor-context';
import { NumberOrFormulaInput } from '@/components/spells/form/fields/NumberOrFormulaInput';
import { Label } from '@/components/ui/label';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import { TARGETING_BOUNDS } from '@/lib/utils/spells/model/schema';

type Value = number | { formula: string };

interface MapNumberFieldProps {
    id: string;
    label: string;
    value: Value | undefined;
    bounds: 'range' | 'zoneRounds';
    onChange: (value: Value | undefined) => void;
    optional?: boolean;
    className?: string;
}

export function MapNumberField({
    id,
    label,
    value,
    bounds,
    onChange,
    optional,
    className = 'col-span-3',
}: MapNumberFieldProps) {
    const { variables } = useAbilityComposition(useAbilityEditor().campaignId);

    const [min, max] = TARGETING_BOUNDS[bounds];

    return (
        <div className={`${className} min-w-0 space-y-1`}>
            <Label htmlFor={id} className="text-xs text-muted-foreground">
                {label}
            </Label>
            <NumberOrFormulaInput
                id={id}
                value={value}
                bounds={{ min, max, step: bounds === 'range' ? 5 : undefined }}
                variables={variables}
                optional={optional}
                onChange={onChange}
            />
        </div>
    );
}
