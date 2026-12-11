// How many dialogs hold the lock, and the page's own inline `overflow` and
// `scrollbar-gutter`, which the last one gives back.
let holders = 0;
let previous = '';
let previousGutter = '';

/**
 * Stops the page scrolling behind an open dialog, and returns the function that
 * lets it scroll again. `<dialog>.showModal()` makes the page behind it inert,
 * but does not stop it scrolling, so a modal surface takes this lock while it is
 * open.
 *
 * Hiding the overflow takes away a classic scrollbar, as Windows and Linux draw
 * by default, which would widen the page under the dialog: while the page shows
 * one, its gutter is kept with `scrollbar-gutter: stable`. An overlay scrollbar
 * takes no room, and is left alone.
 *
 * The lock is counted: stacked dialogs (a confirm-dialog over a drawer) share
 * it, and the page's own `overflow` comes back only when the last one lets go.
 * Browser only: call it from a lifecycle that never runs on the server.
 */
export function lockScroll(): () => void {
    const root = document.documentElement;
    if (holders === 0) {
        previous = root.style.overflow;
        previousGutter = root.style.scrollbarGutter;
        const scrollbar = window.innerWidth - root.clientWidth > 0;
        if (scrollbar && getComputedStyle(root).scrollbarGutter === 'auto') {
            root.style.scrollbarGutter = 'stable';
        }
        root.style.overflow = 'hidden';
    }
    holders += 1;
    let released = false;
    return () => {
        if (released) return;
        released = true;
        holders -= 1;
        if (holders === 0) {
            root.style.overflow = previous;
            root.style.scrollbarGutter = previousGutter;
        }
    };
}
