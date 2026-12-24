'use client';

import * as React from 'react';
import * as SwitchPrimitives from '@radix-ui/react-switch';

import { cn } from '@/lib/utils';

const Switch = React.forwardRef<
    React.ElementRef<typeof SwitchPrimitives.Root>,
    React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root> & {
        size?: 'default' | 'lg';
    }
>(({ className, size = 'default', ...props }, ref) => (
    <SwitchPrimitives.Root
        className={cn(
            'peer relative inline-flex shrink-0 cursor-pointer items-center rounded-full border border-hud-line bg-hud-inset transition-colors duration-200 hover:border-hud-accent before:absolute before:-inset-y-[9px] before:inset-x-0 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-hud-accent data-[state=checked]:bg-hud-accent',
            size === 'lg' ? 'h-7 w-[52px]' : 'h-[22px] w-10',
            className
        )}
        {...props}
        ref={ref}
    >
        <SwitchPrimitives.Thumb
            className={cn(
                'pointer-events-none block rounded-full bg-hud-panel-2 shadow-[var(--hud-sh-btn)] ring-0 transition-transform duration-200 ease-[var(--ease-out)] data-[state=unchecked]:translate-x-[2px]',
                size === 'lg'
                    ? 'size-[22px] data-[state=checked]:translate-x-[26px] data-[state=unchecked]:bg-hud-muted'
                    : 'size-4 data-[state=checked]:translate-x-[20px]'
            )}
        />
    </SwitchPrimitives.Root>
));

Switch.displayName = SwitchPrimitives.Root.displayName;

export { Switch };
