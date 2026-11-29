'use client';

import type { ComponentProps } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function PanelButton({
    className,
    ...props
}: Omit<ComponentProps<typeof Button>, 'variant' | 'size'>) {
    return (
        <Button
            type="button"
            variant="outline"
            className={cn('w-full justify-start px-2 text-sm', className)}
            {...props}
        />
    );
}
