import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    activeToastStack,
    claimToasts,
    getToasts,
    holdToasts,
    releaseToastStack,
    releaseToasts,
    resetToasts,
    subscribeToasts,
    toast,
} from './toast.js';

beforeEach(() => {
    vi.useFakeTimers();
});

const stacks: object[] = [];

afterEach(() => {
    for (const stack of stacks.splice(0)) releaseToastStack(stack);
    resetToasts();
    vi.useRealTimers();
});

// A stack that shows the queue, `max` at a time.
const stack = (max: number) => {
    const s = {};
    stacks.push(s);
    claimToasts(s, max);
    return s;
};

const ids = () => getToasts().map((item) => item.id);

describe('the toast queue', () => {
    it('queues a toast and returns its id, one more each time', () => {
        const first = toast.show({ title: 'One' });
        const second = toast.show({ title: 'Two' });
        expect(second).toBe(first + 1);
        expect(ids()).toEqual([first, second]);
    });

    it('defaults to an info toast of 4000 ms, and keeps what it is given', () => {
        const link = document.createElement('a');
        const id = toast.show({ title: 'Title', body: link });
        expect(getToasts().find((item) => item.id === id)).toEqual({
            id,
            variant: 'info',
            title: 'Title',
            body: link,
            duration: 4000,
            action: undefined,
            leaving: false,
            waiting: false,
        });
        expect(getToasts()[0]?.body).toBe(link);
    });

    it('shows with no options', () => {
        const id = toast.show();
        expect(ids()).toEqual([id]);
    });

    it('has a shortcut per variant, taking a title, a body and the other options', () => {
        toast.info('a', 'b');
        toast.success('c');
        toast.warning('d', 'e', { duration: 10 });
        toast.danger('f', undefined, { duration: 0 });
        expect(
            getToasts().map(({ variant, title, body, duration }) => ({
                variant,
                title,
                body,
                duration,
            })),
        ).toEqual([
            { variant: 'info', title: 'a', body: 'b', duration: 4000 },
            { variant: 'success', title: 'c', body: undefined, duration: 4000 },
            { variant: 'warning', title: 'd', body: 'e', duration: 10 },
            { variant: 'danger', title: 'f', body: undefined, duration: 0 },
        ]);
    });
});

describe('dismissing', () => {
    it('plays the exit first, then takes the toast out 220 ms later', () => {
        const id = toast.show({ title: 'x', duration: 0 });
        toast.dismiss(id);
        expect(getToasts()[0]?.leaving).toBe(true);
        vi.advanceTimersByTime(219);
        expect(ids()).toEqual([id]);
        vi.advanceTimersByTime(1);
        expect(ids()).toEqual([]);
    });

    it('dismisses on its own after the duration', () => {
        const id = toast.show({ title: 'x', duration: 1000 });
        vi.advanceTimersByTime(999);
        expect(getToasts()[0]?.leaving).toBe(false);
        vi.advanceTimersByTime(1);
        expect(getToasts()[0]?.leaving).toBe(true);
        vi.advanceTimersByTime(220);
        expect(ids()).not.toContain(id);
    });

    it('stays until dismissed with a duration of 0', () => {
        toast.show({ title: 'x', duration: 0 });
        vi.advanceTimersByTime(60_000);
        expect(getToasts()).toHaveLength(1);
        expect(getToasts()[0]?.leaving).toBe(false);
    });

    it('leaves the others alone', () => {
        const a = toast.show({ title: 'a', duration: 0 });
        const b = toast.show({ title: 'b', duration: 0 });
        toast.dismiss(a);
        vi.advanceTimersByTime(220);
        expect(ids()).toEqual([b]);
    });

    it('does nothing for an id that is not queued, or one already leaving', () => {
        const id = toast.show({ title: 'x', duration: 0 });
        const listener = vi.fn();
        subscribeToasts(listener);
        toast.dismiss(id + 100);
        expect(listener).not.toHaveBeenCalled();
        toast.dismiss(id);
        toast.dismiss(id);
        expect(listener).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(220);
        expect(listener).toHaveBeenCalledTimes(2);
        toast.dismiss(id);
        expect(listener).toHaveBeenCalledTimes(2);
    });

    it('stops the clock of a toast that is dismissed by hand', () => {
        const id = toast.show({ title: 'x', duration: 1000 });
        toast.dismiss(id);
        vi.advanceTimersByTime(220);
        const listener = vi.fn();
        subscribeToasts(listener);
        vi.advanceTimersByTime(5000);
        expect(listener).not.toHaveBeenCalled();
    });
});

describe('holding', () => {
    it('stops every clock, and goes on with the time each had left', () => {
        const a = toast.show({ title: 'a', duration: 1000 });
        vi.advanceTimersByTime(400);
        const b = toast.show({ title: 'b', duration: 1000 });
        holdToasts('pointer');
        vi.advanceTimersByTime(60_000);
        expect(getToasts().every((item) => !item.leaving)).toBe(true);
        releaseToasts('pointer');
        vi.advanceTimersByTime(599);
        expect(getToasts().find((item) => item.id === a)?.leaving).toBe(false);
        vi.advanceTimersByTime(1);
        expect(getToasts().find((item) => item.id === a)?.leaving).toBe(true);
        vi.advanceTimersByTime(399);
        expect(getToasts().find((item) => item.id === b)?.leaving).toBe(false);
        vi.advanceTimersByTime(1);
        expect(getToasts().find((item) => item.id === b)?.leaving).toBe(true);
    });

    it('starts the clock of a toast raised while held only once released', () => {
        holdToasts('focus');
        toast.show({ title: 'x', duration: 1000 });
        vi.advanceTimersByTime(5000);
        expect(getToasts()[0]?.leaving).toBe(false);
        releaseToasts('focus');
        vi.advanceTimersByTime(1000);
        expect(getToasts()[0]?.leaving).toBe(true);
    });

    it('keeps the time over several holds, and needs every key let go', () => {
        toast.show({ title: 'x', duration: 1000 });
        vi.advanceTimersByTime(300);
        holdToasts('a');
        holdToasts('b');
        holdToasts('a');
        releaseToasts('a');
        vi.advanceTimersByTime(5000);
        expect(getToasts()[0]?.leaving).toBe(false);
        releaseToasts('b');
        releaseToasts('b');
        vi.advanceTimersByTime(699);
        expect(getToasts()[0]?.leaving).toBe(false);
        vi.advanceTimersByTime(1);
        expect(getToasts()[0]?.leaving).toBe(true);
    });

    it('holds while the page is hidden', () => {
        const hidden = vi
            .spyOn(document, 'hidden', 'get')
            .mockReturnValue(true);
        toast.show({ title: 'x', duration: 1000 });
        document.dispatchEvent(new Event('visibilitychange'));
        vi.advanceTimersByTime(5000);
        expect(getToasts()[0]?.leaving).toBe(false);
        hidden.mockReturnValue(false);
        document.dispatchEvent(new Event('visibilitychange'));
        vi.advanceTimersByTime(1000);
        expect(getToasts()[0]?.leaving).toBe(true);
        hidden.mockRestore();
    });
});

describe('the stack that shows the queue', () => {
    it('is the last one to claim it, until it lets go', () => {
        const page = stack(3);
        expect(activeToastStack()).toBe(page);
        const dialog = stack(3);
        expect(activeToastStack()).toBe(dialog);
        releaseToastStack(dialog);
        expect(activeToastStack()).toBe(page);
        releaseToastStack(page);
        expect(activeToastStack()).toBeUndefined();
    });

    it('shows its max; the rest wait, with their clocks not started', () => {
        stack(2);
        const [a, b, c] = [1, 2, 3].map((n) =>
            toast.show({ title: String(n), duration: 1000 }),
        );
        const waiting = () =>
            getToasts()
                .filter((item) => item.waiting)
                .map((item) => item.id);
        expect(waiting()).toEqual([c]);
        vi.advanceTimersByTime(1000);
        // a and b leave; c shows, and its clock starts now.
        expect(waiting()).toEqual([]);
        vi.advanceTimersByTime(999);
        expect(getToasts().find((item) => item.id === c)?.leaving).toBe(false);
        vi.advanceTimersByTime(1);
        expect(getToasts().find((item) => item.id === c)?.leaving).toBe(true);
        expect(ids()).not.toContain(a);
        expect(ids()).not.toContain(b);
    });

    it('lets the next one in as soon as one starts to leave', () => {
        stack(1);
        const a = toast.show({ title: 'a', duration: 0 });
        const b = toast.show({ title: 'b', duration: 0 });
        expect(getToasts().map((item) => item.waiting)).toEqual([false, true]);
        toast.dismiss(a);
        expect(getToasts().find((item) => item.id === b)?.waiting).toBe(false);
    });

    it('shows them all with a max of 0, or with no stack', () => {
        for (let n = 0; n < 5; n++) toast.show({ title: String(n) });
        expect(getToasts().some((item) => item.waiting)).toBe(false);
        stack(0);
        expect(getToasts().some((item) => item.waiting)).toBe(false);
    });

    it('tells the listeners when it changes', () => {
        const listener = vi.fn();
        subscribeToasts(listener);
        stack(3);
        expect(listener).toHaveBeenCalledTimes(1);
    });
});

describe('listening', () => {
    it('tells a listener the queue after each change, until it stops', () => {
        const listener = vi.fn();
        const stop = subscribeToasts(listener);
        const id = toast.show({ title: 'x', duration: 0 });
        expect(listener).toHaveBeenLastCalledWith([
            expect.objectContaining({ id, leaving: false }),
        ]);
        toast.dismiss(id);
        expect(listener).toHaveBeenLastCalledWith([
            expect.objectContaining({ id, leaving: true }),
        ]);
        stop();
        listener.mockClear();
        toast.show({ title: 'y' });
        expect(listener).not.toHaveBeenCalled();
    });

    it('is emptied, and its clocks, exits and holds stopped, by a reset', () => {
        toast.show({ title: 'a', duration: 1000 });
        const b = toast.show({ title: 'b', duration: 0 });
        toast.dismiss(b);
        holdToasts('pointer');
        resetToasts();
        expect(getToasts()).toEqual([]);
        const listener = vi.fn();
        subscribeToasts(listener);
        vi.advanceTimersByTime(5000);
        expect(listener).not.toHaveBeenCalled();
    });
});
