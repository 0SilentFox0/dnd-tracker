'use client';

import { useTranslations } from 'next-intl';

import type { ActionFormProps } from './types';

import { SelectField } from '@/components/ui/select-field';
import { Textarea } from '@/components/ui/textarea';
import { PLAN_LIMITS } from '@/lib/constants/battle-plan';

const AUDIENCES = ['dm', 'players', 'all'] as const;

export function MessageAction({
    action,
    onChange,
}: ActionFormProps<'message'>) {
    const t = useTranslations('battlePlan');

    return (
        <div className="grid gap-2">
            <Textarea
                aria-label={t('editor.text')}
                placeholder={t('editor.text')}
                maxLength={PLAN_LIMITS.text}
                value={action.text}
                onChange={(e) => onChange({ ...action, text: e.target.value })}
            />
            <SelectField
                aria-label={t('editor.audience')}
                value={action.audience}
                options={AUDIENCES.map((a) => ({
                    value: a,
                    label: t(`audience.${a}`),
                }))}
                onValueChange={(audience) =>
                    onChange({
                        ...action,
                        audience: audience as (typeof AUDIENCES)[number],
                    })
                }
            />
        </div>
    );
}
