'use client';

import * as React from 'react';
import * as LabelPrimitive from '@radix-ui/react-label';

import { cn } from '@/lib/utils';

const HUD_LABEL =
    'hud-sc mb-1.5 flex items-center gap-2 text-lg leading-none text-hud-text select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50';

type LabelProps = React.ComponentProps<typeof LabelPrimitive.Root> & {
    /** `plain` drops the HUD typography: a bare `<label>` styled only by `className`. */
    variant?: 'hud' | 'plain';
};

function Label({ className, variant = 'hud', ...props }: LabelProps) {
    return (
        <LabelPrimitive.Root
            data-slot="label"
            className={
                variant === 'plain' ? className : cn(HUD_LABEL, className)
            }
            {...props}
        />
    );
}

export { Label };
