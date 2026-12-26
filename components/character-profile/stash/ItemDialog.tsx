'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';
import { editItemBody, type ItemForm, itemFormOf } from './item-form';
import { ItemFormFields } from './ItemFormFields';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { INGREDIENT_SLUG_RE } from '@/lib/constants/spells/ingredients';
import { useStashAction } from '@/lib/hooks/characters';
import {
    useDialogSession,
    useGuardedClose,
    useNotify,
} from '@/lib/hooks/common';
import { changedFields } from '@/lib/utils/common/records/changed-fields';
import { ingredientKey as ingredientSlug } from '@/lib/utils/spells/ingredients';
import type { SpecialItem } from '@/types/characters/inventory';

interface ItemDialogProps {
    item: SpecialItem | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function ItemDialog({ item, open, onOpenChange }: ItemDialogProps) {
    const { campaignId, characterId } = useProfile();

    const t = useTranslations('inventory');

    const tc = useTranslations('common.actions');

    const tf = useTranslations('common.form');

    const uid = useId();

    const action = useStashAction(campaignId, characterId);

    const notify = useNotify();

    const begin = useDialogSession(open);

    // only what differs from the opening values is sent: the item may be used behind the dialog
    const [opened] = useState(() => itemFormOf(item));

    const [form, setForm] = useState(opened);

    const { name, quantity, worthGp, ingredient } = form;

    const set = (patch: Partial<ItemForm>) =>
        setForm((f) => ({ ...f, ...patch }));

    const qty = Math.floor(Number(quantity));

    const worth = worthGp.trim() === '' ? undefined : Number(worthGp);

    const ingredientKey = ingredient.trim()
        ? ingredientSlug(ingredient)
        : undefined;

    const hint = !name.trim()
        ? tf('nameRequired')
        : !(qty >= 1)
          ? tf('minOne')
          : (worth !== undefined && !(worth >= 0)) ||
              (ingredientKey !== undefined &&
                  !INGREDIENT_SLUG_RE.test(ingredientKey))
            ? tf('checkValues')
            : undefined;

    const invalid = hint !== undefined;

    const close = useGuardedClose(
        Object.keys(changedFields(opened, form)).length > 0,
        () => onOpenChange(false)
    );

    const submit = async () => {
        const changed = changedFields(opened, form);

        if (item && Object.keys(changed).length === 0)
            return onOpenChange(false);

        const fields = {
            name: name.trim(),
            description: form.description.trim() || undefined,
            quantity: qty,
            consumable: form.consumable,
            worthGp: worth,
            ingredient: ingredientKey,
        };

        const isCurrent = begin();

        try {
            await action.mutateAsync(
                item
                    ? editItemBody(item.id, changed, fields, opened)
                    : { action: 'addItem', ...fields }
            );

            if (isCurrent()) onOpenChange(false);
        } catch (err) {
            notify((err as Error).message || t('errors.itemSaveFailed'));
        }
    };

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange: (o) => (o ? onOpenChange(o) : void close()),
                title: item
                    ? t('itemDialog.editTitle')
                    : t('itemDialog.addTitle'),
            }}
            submit={{
                label: tc('save'),
                canSubmit: !invalid,
                hint,
                pending: action.isPending,
            }}
            form={{ id: `${uid}-form` }}
            onSubmit={submit}
        >
            <ItemFormFields uid={uid} form={form} onChange={set} />
        </FormDialog>
    );
}
