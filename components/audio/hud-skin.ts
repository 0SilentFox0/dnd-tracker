// --audio-* are set only by light palettes (bronze-on-gold is unreadable there); the fallbacks are the dark look
const BRONZE =
    'border border-[var(--hud-act-bronze-2)] bg-gradient-to-b from-[var(--audio-btn-top,var(--hud-act-bronze-3))] to-hud-field text-[var(--audio-btn-ink,var(--hud-act-bronze-1))] shadow-[inset_0_1px_0_var(--hud-hi)] hover:border-[var(--hud-act-bronze-4)] hover:text-[var(--audio-btn-ink-hover,var(--hud-act-gold-1))]';

export const AUDIO_SKIN = {
    sound: 'flex size-9 shrink-0 items-center justify-center rounded-sm border border-hud-line bg-transparent text-hud-muted hover:border-hud-accent hover:text-hud-ink',
    soundOn: 'border-hud-accent bg-hud-accent/10 text-hud-accent-fg',
    heading:
        'hud-sc text-sm tracking-[.1em] text-[color-mix(in_srgb,var(--hud-accent-fg)_75%,var(--hud-muted))]',
    transport:
        'size-12 rounded-full border-2 border-[var(--hud-act-bronze-2)] bg-hud-field text-hud-text hover:border-[var(--hud-act-bronze-4)] hover:text-hud-ink disabled:opacity-50',
    transportPrimary:
        'size-12 rounded-full border-2 border-[var(--hud-act-gold-2)] bg-hud-field text-[var(--audio-play-ink,var(--hud-act-gold-1))] shadow-[0_0_10px_color-mix(in_srgb,var(--hud-act-gold-2)_45%,transparent)] hover:text-[var(--audio-play-ink-hover,var(--hud-act-gold-3))] disabled:opacity-50',
    bronzeButton: `hud-sc h-11 w-full gap-2 rounded-sm text-base ${BRONZE}`,
    field: 'h-11 w-full rounded-sm border border-hud-rule bg-hud-field pl-9 text-base text-hud-ink placeholder:text-hud-muted',
    select: 'h-11 min-w-0 rounded-sm border-hud-rule bg-hud-field px-3 py-0 text-base text-hud-text shadow-none data-[size=default]:h-11 dark:bg-hud-field dark:hover:bg-hud-field',
    group: 'hud-sc sticky top-0 z-[1] flex w-full items-center gap-2 border border-hud-rule bg-hud-field px-2.5 py-2 text-left text-sm tracking-[.08em] text-[color-mix(in_srgb,var(--hud-accent-fg)_75%,var(--hud-muted))]',
    row: 'min-w-0 flex-1 truncate rounded-sm px-2 py-2.5 text-left text-base text-hud-ink hover:bg-hud-accent/15',
    rowCurrent: 'bg-hud-accent-fg/10 text-hud-accent-fg',
    edit: 'flex size-9 shrink-0 items-center justify-center rounded-sm border border-[var(--hud-act-bronze-2)] bg-hud-field text-[var(--hud-act-bronze-1)] hover:text-[var(--hud-act-gold-1)]',
    separator: 'border-b border-hud-rule/60',
} as const;
