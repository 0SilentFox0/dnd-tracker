'use client';

import { useTranslations } from 'next-intl';

import type { ItemForm } from './item-form';

import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormField } from '@/components/ui/labeled-input';
import { Textarea } from '@/components/ui/textarea';

export function ItemFormFields({
    uid,
    form,
    onChange,
}: {
    uid: string;
    form: ItemForm;
    onChange(patch: Partial<ItemForm>): void;
}) {
    const t = useTranslations('inventory');

    return (
        <>
            <FormField label={t('itemDialog.name')} htmlFor={`${uid}-name`}>
                <Input
                    id={`${uid}-name`}
                    maxLength={80}
                    value={form.name}
                    onChange={(e) => onChange({ name: e.target.value })}
                    className="h-11"
                    autoFocus
                />
            </FormField>
            <FormField
                label={t('itemDialog.description')}
                htmlFor={`${uid}-description`}
            >
                <Textarea
                    id={`${uid}-description`}
                    maxLength={500}
                    value={form.description}
                    onChange={(e) => onChange({ description: e.target.value })}
                    rows={3}
                />
            </FormField>
            <FormField
                label={t('itemDialog.quantity')}
                htmlFor={`${uid}-quantity`}
            >
                <Input
                    type="number"
                    min={1}
                    step={1}
                    inputMode="numeric"
                    id={`${uid}-quantity`}
                    value={form.quantity}
                    onChange={(e) => onChange({ quantity: e.target.value })}
                    className="h-11"
                />
            </FormField>
            <FormField
                label={t('itemDialog.worthGp')}
                htmlFor={`${uid}-worthGp`}
            >
                <Input
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    id={`${uid}-worthGp`}
                    value={form.worthGp}
                    onChange={(e) => onChange({ worthGp: e.target.value })}
                    className="h-11"
                />
            </FormField>
            <FormField
                label={t('itemDialog.ingredient')}
                htmlFor={`${uid}-ingredient`}
            >
                <Input
                    id={`${uid}-ingredient`}
                    maxLength={40}
                    value={form.ingredient}
                    onChange={(e) => onChange({ ingredient: e.target.value })}
                    className="h-11"
                />
            </FormField>
            <Label
                variant="plain"
                className="flex min-h-11 items-center gap-2 text-sm text-hud-ink"
            >
                <Checkbox
                    checked={form.consumable}
                    onCheckedChange={(v) =>
                        onChange({ consumable: v === true })
                    }
                    className="size-4"
                />
                {t('itemDialog.consumable')}
            </Label>
        </>
    );
}
