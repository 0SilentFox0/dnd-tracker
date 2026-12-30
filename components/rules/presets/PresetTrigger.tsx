'use client';

import type { ComponentProps } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown } from 'lucide-react';

import { Button } from '@/components/ui/button';

export function PresetTrigger(props: ComponentProps<typeof Button>) {
    const t = useTranslations('rulesBuilder');

    return (
        <Button type="button" variant="outline" {...props}>
            {t('builder.presets')}
            <ChevronDown aria-hidden />
        </Button>
    );
}
