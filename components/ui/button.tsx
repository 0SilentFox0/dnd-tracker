import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { DISABLED_CLASS } from '@/components/ui/disabled';
import { cn } from '@/lib/utils';

const OUTLINE =
    'bg-hud-panel-2 border border-hud-line text-hud-ink shadow-[inset_0_1px_0_var(--hud-hi),var(--hud-sh-btn)] hover:border-hud-accent/60 hover:brightness-110';

const buttonVariants = cva(
    `hud-body cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-base ds-interactive pointer-coarse:min-h-11 active:translate-y-px active:shadow-none ${DISABLED_CLASS} [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none aria-invalid:border-hud-crimson`,
    {
        variants: {
            variant: {
                default:
                    'hud-sc text-lg hover:brightness-110 bg-hud-accent text-hud-accent-ink border border-hud-accent-2 shadow-[inset_0_1px_0_rgba(255,255,255,.2),inset_0_-2px_0_rgba(0,0,0,.2)]',
                destructive: `${OUTLINE} text-hud-crimson-fg`,
                outline: OUTLINE,
                ghost: 'text-hud-muted hover:text-hud-ink',
                link: 'text-hud-muted underline-offset-4 hover:text-hud-ink hover:underline',
            },
            size: {
                default: 'h-10 px-4 py-2 has-[>svg]:px-3',
                sm: 'h-8 gap-1.5 px-3 text-sm has-[>svg]:px-2.5',
                lg: 'h-12 px-6 has-[>svg]:px-4',
                tile: 'h-auto flex-col items-start gap-0.5 px-3 py-2 text-left whitespace-normal',
                chip: 'h-auto min-h-8 max-w-full shrink gap-1.5 px-3 py-1 text-left text-sm whitespace-normal has-[>svg]:px-2.5',
                icon: 'size-10 pointer-coarse:min-w-11',
                'icon-sm': 'size-8 pointer-coarse:min-w-11',
                'icon-lg': 'size-12 pointer-coarse:min-w-11',
            },
        },
        defaultVariants: {
            variant: 'default',
            size: 'default',
        },
    }
);

function Button({
    className,
    variant = 'default',
    size = 'default',
    asChild = false,
    ...props
}: React.ComponentProps<'button'> &
    VariantProps<typeof buttonVariants> & {
        asChild?: boolean;
    }) {
    const Comp = asChild ? Slot : 'button';

    return (
        <Comp
            data-slot="button"
            data-variant={variant}
            data-size={size}
            className={cn(buttonVariants({ variant, size, className }))}
            {...props}
        />
    );
}

export { Button, buttonVariants };
