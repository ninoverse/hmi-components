import { css } from 'lit';

/* Skeleton — animated placeholder for loading content. A highlight sweeps
   across the surface, from the inline start to the inline end, to hint "data
   on the way". Use as an inline-block so it can stand in for text on the same
   baseline.

   The sizing lives on :host rather than on .base: `width: 100%` resolves
   against the containing block, and an inline-block host with no width of
   its own would shrink-wrap a percentage-width child to nothing. .base
   fills whatever box the host ends up with.

   The surface and its sweep are the shared shimmer, shimmerStyles in
   src/elements/shared/shimmer.styles.ts, which hmi-image's placeholder
   uses too: it draws v5's moving gradient frame for frame. Ported from
   src/components/styled/skeleton.styled.css. */
export const styles = css`
    :host {
        display: inline-block;
        border-radius: var(--corner-extra-small);
    }

    :host([variant='text']) {
        width: 100%;
        height: 1.5em;
        vertical-align: middle;
    }

    :host([variant='rect']) {
        width: 100%;
        height: calc(var(--_base) * 1);
    }

    :host([variant='circle']) {
        width: calc(var(--_base) * 5);
        height: calc(var(--_base) * 5);
        border-radius: 50%;
    }

    .base {
        /* Must be a block box: an inline <span> ignores width/height, which
           would collapse the shimmer surface to 0x0. */
        display: block;
        position: relative;
        width: 100%;
        height: 100%;
        border-radius: inherit;
    }
`;
