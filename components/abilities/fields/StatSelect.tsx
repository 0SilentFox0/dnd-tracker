'use client';

import type { FieldProps } from './FieldRenderer';
import { SelectInput } from './SelectInput';

import { useAbilityEditor } from '@/components/abilities/editor/editor-context';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';

export function StatSelect(props: FieldProps<string | undefined>) {
    const { campaignId, offersStat } = useAbilityEditor();

    const stats: readonly string[] = useAbilityComposition(campaignId).stats;

    // a stat stored before the composition changed stays visible
    const options = (props.meta.options ?? []).filter(
        (o) =>
            o.value === props.value ||
            (stats.includes(o.value) && (offersStat?.(o.value) ?? true))
    );

    return <SelectInput {...props} meta={{ ...props.meta, options }} />;
}
