import { isServer } from 'lit';

/** The tone of a toast, which picks its icon and colour. */
export type ToastVariant = 'info' | 'success' | 'warning' | 'danger';

/** What a toast's title or body holds: text, or a DOM node the caller built. */
export type ToastContent = string | Node;

/** A button in a toast, such as Undo or Retry. */
export interface ToastAction {
    /** The button's text. */
    label: string;
    /** Called when the user presses the button. The toast is dismissed after it. */
    onAction: () => void;
}

export interface ToastOptions {
    /** Tone, which selects the icon and colour. @default 'info' */
    variant?: ToastVariant;
    /** Bold heading line. */
    title?: ToastContent | undefined;
    /** Secondary message line. */
    body?: ToastContent | undefined;
    /** Auto-dismiss after this many milliseconds. 0 disables auto-dismiss. @default 4000 */
    duration?: number;
    /** A button that runs `onAction`, then dismisses the toast. Make the same action reachable elsewhere too: the toast goes away. */
    action?: ToastAction | undefined;
}

/** A queued toast, as the stack renders it. */
export interface ToastItem {
    readonly id: number;
    readonly variant: ToastVariant;
    readonly title?: ToastContent | undefined;
    readonly body?: ToastContent | undefined;
    readonly duration: number;
    readonly action?: ToastAction | undefined;
    /** Set while it plays its exit animation, before it leaves the queue. */
    readonly leaving: boolean;
    /** Set while it waits for room: the stack shows at most its `max`. Its clock has not started. */
    readonly waiting: boolean;
}

type Listener = (items: readonly ToastItem[]) => void;

interface Timer {
    handle: ReturnType<typeof setTimeout> | undefined;
    started: number;
    remaining: number;
}

const EXIT_DURATION = 220;
const DEFAULT_DURATION = 4000;

const listeners = new Set<Listener>();
const timers = new Map<number, Timer>();
const exits = new Map<number, ReturnType<typeof setTimeout>>();
// What stops every clock: a stack the pointer or focus is in, a hidden page.
const holds = new Set<unknown>();
// The stacks that can show the queue, the last one showing it.
const stacks: object[] = [];
const limits = new Map<object, number>();
// The modal dialogs that draw a relay stack inside themselves.
const relayHosts = new WeakSet<object>();
let items: readonly ToastItem[] = [];
let nextId = 0;
let watchingVisibility = false;

const now = () => performance.now();

// How many toasts the stack that shows the queue shows at once.
function limit(): number {
    const stack = stacks.at(-1);
    const max = stack ? (limits.get(stack) ?? 0) : 0;
    return max > 0 ? max : Number.POSITIVE_INFINITY;
}

// Marks the toasts that wait for room, oldest first in.
function withWaiting(next: readonly ToastItem[]): readonly ToastItem[] {
    const max = limit();
    let shown = 0;
    return next.map((item) => {
        const waiting = !item.leaving && shown >= max;
        if (!item.leaving && !waiting) shown++;
        return item.waiting === waiting ? item : { ...item, waiting };
    });
}

// Runs the clock of each toast that is shown and not held, and stops the rest,
// keeping the time each has left.
function syncClocks(): void {
    const held = holds.size > 0;
    for (const item of items) {
        const timer = timers.get(item.id);
        if (!timer) continue;
        const run = !held && !item.waiting && !item.leaving;
        if (run && timer.handle === undefined) {
            timer.started = now();
            timer.handle = setTimeout(() => {
                timers.delete(item.id);
                dismiss(item.id);
            }, timer.remaining);
        } else if (!run && timer.handle !== undefined) {
            clearTimeout(timer.handle);
            timer.handle = undefined;
            timer.remaining = Math.max(
                0,
                timer.remaining - (now() - timer.started),
            );
        }
    }
}

function publish(next: readonly ToastItem[]): void {
    items = withWaiting(next);
    syncClocks();
    for (const listener of listeners) listener(items);
}

// A hidden page stops every clock, so no toast runs out unseen.
function watchVisibility(): void {
    if (watchingVisibility || typeof document === 'undefined') return;
    watchingVisibility = true;
    const update = () => {
        if (document.hidden) holdToasts(document);
        else releaseToasts(document);
    };
    document.addEventListener('visibilitychange', update);
    update();
}

/** Starts the exit animation of a toast, and takes it out of the queue once it has played. Does nothing for an id that is not queued. */
function dismiss(id: number): void {
    if (isServer) return;
    const item = items.find((candidate) => candidate.id === id);
    if (!item || item.leaving) return;
    const timer = timers.get(id);
    if (timer) {
        clearTimeout(timer.handle);
        timers.delete(id);
    }
    publish(
        items.map((candidate) =>
            candidate.id === id ? { ...candidate, leaving: true } : candidate,
        ),
    );
    exits.set(
        id,
        setTimeout(() => {
            exits.delete(id);
            publish(items.filter((candidate) => candidate.id !== id));
        }, EXIT_DURATION),
    );
}

/** Queues a toast and returns its id. Does nothing on the server, and returns 0. */
function show(options: ToastOptions = {}): number {
    if (isServer) return 0;
    watchVisibility();
    const id = ++nextId;
    const duration = options.duration ?? DEFAULT_DURATION;
    if (duration > 0)
        timers.set(id, { handle: undefined, started: 0, remaining: duration });
    publish([
        ...items,
        {
            id,
            variant: options.variant ?? 'info',
            title: options.title,
            body: options.body,
            duration,
            action: options.action,
            leaving: false,
            waiting: false,
        },
    ]);
    return id;
}

type ShortcutOptions = Omit<ToastOptions, 'variant' | 'title' | 'body'>;

/**
 * Imperative toast API. Call `toast.show(...)` (or the `info`/`success`/
 * `warning`/`danger` shortcuts) from anywhere to enqueue a toast; mount a single
 * `<hmi-toast>` near your app root to display them. `show` returns the toast's id,
 * which `dismiss` takes. The queue is module-level state, shown by one stack at a
 * time; a second copy of this module (a second bundle) has a queue of its own.
 *
 * @example
 * toast.success('Saved', 'Your changes are live.');
 * toast.info('Message archived', undefined, {
 *     action: { label: 'Undo', onAction: () => restore(message) },
 * });
 * const id = toast.show({ variant: 'info', title: 'Working…', duration: 0 });
 * toast.dismiss(id);
 */
export const toast = {
    show,
    dismiss,
    info: (
        title: ToastContent,
        body?: ToastContent,
        options?: ShortcutOptions,
    ) => show({ ...options, variant: 'info', title, body }),
    success: (
        title: ToastContent,
        body?: ToastContent,
        options?: ShortcutOptions,
    ) => show({ ...options, variant: 'success', title, body }),
    warning: (
        title: ToastContent,
        body?: ToastContent,
        options?: ShortcutOptions,
    ) => show({ ...options, variant: 'warning', title, body }),
    danger: (
        title: ToastContent,
        body?: ToastContent,
        options?: ShortcutOptions,
    ) => show({ ...options, variant: 'danger', title, body }),
};

/** The toasts that are queued now, the leaving and waiting ones included. */
export function getToasts(): readonly ToastItem[] {
    return items;
}

/** Calls `listener` with the queue whenever it changes, or the stack showing it does. Returns the function that stops it. */
export function subscribeToasts(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

/** Stops every toast's clock while `key` holds it, keeping the time each has left. Holding with the same key twice is the same as once. */
export function holdToasts(key: unknown): void {
    if (holds.has(key)) return;
    holds.add(key);
    syncClocks();
}

/** Lets go of a hold: the clocks go on with the time they had left once nothing holds them. */
export function releaseToasts(key: unknown): void {
    if (!holds.delete(key)) return;
    syncClocks();
}

/**
 * Makes `stack` the one that shows the queue, showing at most `max` toasts (0 for
 * all), until it is released or another stack claims. Claiming again updates
 * `max` and keeps its place.
 */
export function claimToasts(stack: object, max: number): void {
    limits.set(stack, max);
    if (!stacks.includes(stack)) stacks.push(stack);
    publish(items);
}

/** Gives the queue back to the stack that showed it before `stack` claimed it. */
export function releaseToastStack(stack: object): void {
    const index = stacks.indexOf(stack);
    if (index < 0) return;
    stacks.splice(index, 1);
    limits.delete(stack);
    publish(items);
}

/** The stack that shows the queue now, if any. */
export function activeToastStack(): object | undefined {
    return stacks.at(-1);
}

/** Marks a modal dialog whose shadow root draws a relay stack, which shows the queue in place of the one it covers. */
export function markToastRelayHost(host: Element): void {
    relayHosts.add(host);
}

/** Whether `stack` is a modal dialog's relay stack: one in the shadow root of a marked dialog. */
export function isToastRelay(stack: Element): boolean {
    const root = stack.getRootNode();
    return 'host' in root && relayHosts.has(root.host as Element);
}

/** Empties the queue and stops every clock and every hold. For tests. */
export function resetToasts(): void {
    for (const timer of timers.values()) clearTimeout(timer.handle);
    for (const exit of exits.values()) clearTimeout(exit);
    timers.clear();
    exits.clear();
    holds.clear();
    publish([]);
}
