/** The opener of a desk sheet; the bar's menu or first button when it is gone (a menu item). */
export const openerOrBar =
    (book: HTMLElement | null) => (opener: HTMLElement | null) =>
        !opener || opener.isConnected
            ? opener
            : (book?.querySelector<HTMLElement>('.sb-bar-more') ??
              book?.querySelector<HTMLElement>('.sb-bar button') ??
              null);
