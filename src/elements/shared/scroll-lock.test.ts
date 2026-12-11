import { afterEach, describe, expect, it } from 'vitest';
import { lockScroll } from './scroll-lock.js';

const overflow = () => document.documentElement.style.overflow;

const gutter = () => document.documentElement.style.scrollbarGutter;

// Gives the page a classic scrollbar of `width` pixels, as Windows and Linux
// draw by default: the browser under test hides its own.
const scrollbar = (width: number) =>
    Object.defineProperty(document.documentElement, 'clientWidth', {
        configurable: true,
        get: () => window.innerWidth - width,
    });

afterEach(() => {
    document.documentElement.style.overflow = '';
    document.documentElement.style.scrollbarGutter = '';
    delete (document.documentElement as { clientWidth?: number }).clientWidth;
});

describe('lockScroll', () => {
    it('hides the page overflow until released', () => {
        const unlock = lockScroll();
        expect(overflow()).toBe('hidden');
        unlock();
        expect(overflow()).toBe('');
    });

    it('gives back the overflow the page had', () => {
        document.documentElement.style.overflow = 'scroll';
        const unlock = lockScroll();
        expect(overflow()).toBe('hidden');
        unlock();
        expect(overflow()).toBe('scroll');
    });

    it('is counted: stacked locks release the page only when the last lets go', () => {
        const first = lockScroll();
        const second = lockScroll();
        first();
        expect(overflow()).toBe('hidden');
        second();
        expect(overflow()).toBe('');
    });

    it('ignores a second call to the same release', () => {
        const first = lockScroll();
        const second = lockScroll();
        first();
        first();
        expect(overflow()).toBe('hidden');
        second();
        expect(overflow()).toBe('');
    });

    it("keeps a classic scrollbar's gutter while locked, so the page does not widen", () => {
        scrollbar(15);
        const unlock = lockScroll();
        expect(gutter()).toBe('stable');
        unlock();
        expect(gutter()).toBe('');
    });

    it('leaves the gutter alone when the scrollbar takes no room', () => {
        scrollbar(0);
        const unlock = lockScroll();
        expect(gutter()).toBe('');
        unlock();
    });

    it('leaves a gutter the page set itself', () => {
        scrollbar(15);
        document.documentElement.style.scrollbarGutter = 'stable both-edges';
        const unlock = lockScroll();
        expect(gutter()).toBe('stable both-edges');
        unlock();
        expect(gutter()).toBe('stable both-edges');
    });
});
