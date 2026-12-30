/** A solid eight-point rose: the scenario desk's compass is ringed and thin */
export function CompassRose({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 64 64"
            aria-hidden
            fill="currentColor"
            className={className}
        >
            <path
                d="M32 12l5 15 15 5-15 5-5 15-5-15-15-5 15-5z"
                opacity=".65"
                transform="rotate(45 32 32)"
            />
            <path d="M32 0l7 25 25 7-25 7-7 25-7-25-25-7 25-7z" />
            <circle cx="32" cy="32" r="5" fill="var(--palette-page)" />
            <circle cx="32" cy="32" r="2.5" />
        </svg>
    );
}
