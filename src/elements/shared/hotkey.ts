/**
 * Whether a key press is the hotkey, such as `mod+k` or `F8`: `mod` is ⌘ on
 * Apple systems and Ctrl elsewhere, and a modifier the hotkey doesn't name must
 * not be held. The key is compared by what it types, and by the physical key
 * for a letter or a digit, which Alt or Option changes.
 */
export function matchesHotkey(hotkey: string, event: KeyboardEvent): boolean {
    const parts = hotkey
        .toLowerCase()
        .split('+')
        .map((part) => part.trim());
    const key = parts.pop();
    if (!key) return false;
    const apple = /mac|iphone|ipad|ipod/i.test(navigator.platform);
    const want = { ctrl: false, meta: false, alt: false, shift: false };
    for (const part of parts) {
        if (part === 'mod') want[apple ? 'meta' : 'ctrl'] = true;
        else if (part === 'ctrl' || part === 'control') want.ctrl = true;
        else if (part === 'meta' || part === 'cmd' || part === 'command')
            want.meta = true;
        else if (part === 'alt' || part === 'option') want.alt = true;
        else if (part === 'shift') want.shift = true;
        else return false;
    }
    if (
        event.ctrlKey !== want.ctrl ||
        event.metaKey !== want.meta ||
        event.altKey !== want.alt ||
        event.shiftKey !== want.shift
    )
        return false;
    const name = key === 'space' ? ' ' : key;
    if (event.key.toLowerCase() === name) return true;
    if (/^[a-z]$/.test(name)) return event.code === `Key${name.toUpperCase()}`;
    if (/^[0-9]$/.test(name)) return event.code === `Digit${name}`;
    return false;
}
