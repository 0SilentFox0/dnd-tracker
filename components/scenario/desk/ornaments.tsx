import type { SVGProps } from 'react';

import './scenario-desk.css';
import './scenario-desk-context.css';
import './scenario-desk-print.css';
import { cn } from '@/lib/utils';

type SvgProps = SVGProps<SVGSVGElement>;

export function BadgeFrame({ className, ...rest }: SvgProps) {
    return (
        <svg
            viewBox="0 0 160 40"
            preserveAspectRatio="none"
            aria-hidden
            className={cn('absolute inset-0 h-full w-full', className)}
            {...rest}
        >
            <path
                d="M14 2h132l12 18-12 18H14L2 20z"
                fill="var(--sd-badge-fill)"
                stroke="var(--sd-gold)"
                strokeWidth="1.4"
                vectorEffect="non-scaling-stroke"
            />
            <path
                d="M18 6h124l9 14-9 14H18L9 20z"
                fill="none"
                stroke="var(--sd-gold)"
                strokeWidth=".6"
                opacity=".6"
                vectorEffect="non-scaling-stroke"
            />
        </svg>
    );
}

export function CapFrame({ className, ...rest }: SvgProps) {
    return (
        <svg
            viewBox="0 0 86 86"
            preserveAspectRatio="none"
            aria-hidden
            className={cn('absolute inset-0 h-full w-full', className)}
            {...rest}
        >
            <rect
                x="1"
                y="1"
                width="84"
                height="84"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
            />
            <rect
                x="6"
                y="6"
                width="74"
                height="74"
                fill="none"
                stroke="currentColor"
                strokeWidth=".7"
                opacity=".6"
            />
            <path
                d="M1 12h10V1M75 1v10h10M85 74H75v10M11 85V75H1"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
            />
        </svg>
    );
}

export function StarMark({ className, ...rest }: SvgProps) {
    return (
        <svg viewBox="0 0 32 32" aria-hidden className={className} {...rest}>
            <path
                d="M16 2l3 11 11 3-11 3-3 11-3-11L2 16l11-3z"
                fill="currentColor"
                opacity=".9"
            />
            <circle
                cx="16"
                cy="16"
                r="7"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
            />
            <circle cx="16" cy="16" r="2" fill="var(--sd-bg)" />
        </svg>
    );
}

export function StarDivider({ className }: { className?: string }) {
    return (
        <div aria-hidden className={cn('sd-divider', className)}>
            <StarMark />
        </div>
    );
}

export function CompassMark({ className, ...rest }: SvgProps) {
    return (
        <svg viewBox="0 0 48 48" aria-hidden className={className} {...rest}>
            <circle
                cx="24"
                cy="24"
                r="20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
            />
            <circle
                cx="24"
                cy="24"
                r="15"
                fill="none"
                stroke="currentColor"
                strokeWidth=".8"
                opacity=".6"
            />
            <path
                d="M24 4l4 16 16 4-16 4-4 16-4-16L4 24l16-4z"
                fill="currentColor"
                opacity=".85"
            />
            <path
                d="M24 12l2 10 10 2-10 2-2 10-2-10-10-2 10-2z"
                fill="var(--sd-bg)"
                opacity=".7"
            />
        </svg>
    );
}

export function AtmoSilhouette({ position }: { position: 'top' | 'bottom' }) {
    return position === 'top' ? (
        <svg
            viewBox="0 0 1600 420"
            preserveAspectRatio="xMidYMin slice"
            aria-hidden
            className="sd-atmo sd-atmo-top"
        >
            <path
                fill="var(--sd-silhouette)"
                d="M0 0h1600v150l-60-30-50 40-70-70-60 60-40-20-50 50-70-90-40 30-30-60-20 0-10-50-10 50-20 0-30 60-40-30-70 90-50-50-40 20-60-60-70 70-50-40-60 30-80-50-70 60-90-40-80 70-60-30-70 40V0z"
            />
            <path
                fill="var(--sd-silhouette)"
                opacity=".6"
                d="M0 210l90-60 70 40 110-80 90 60 120-70 100 50 80-30 120 70 140-90 110 60 120-40 100 50 110-60 140 80 100-40v-60H0z"
            />
        </svg>
    ) : (
        <svg
            viewBox="0 0 1600 520"
            preserveAspectRatio="xMidYMax slice"
            aria-hidden
            className="sd-atmo sd-atmo-bottom"
        >
            <path
                fill="var(--sd-silhouette)"
                d="M0 520V260l20-40 16 40 14-80 18 80 12-50 16 50 20-110 22 110 14-60 16 60 18-90 20 90 16-40 20 40 30-130 30 130 20-60 20 60v240zM1600 520V300l-18-40-16 40-14-70-16 70-14-50-16 50-22-100-20 100-14-50-16 50-20-80-20 80v220z"
            />
            <path
                fill="var(--sd-silhouette)"
                opacity=".5"
                d="M0 520V420c200-40 400-60 600-40s500 30 1000-30v170z"
            />
        </svg>
    );
}
