import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    HmiImage,
    type ImageErrorDetail,
    type ImageLoadDetail,
} from './image.js';

export type {
    ImageErrorDetail,
    ImageFetchPriority,
    ImageFit,
    ImageLoadDetail,
    ImageRadius,
    ImageSource,
} from './image.js';

/**
 * React wrapper for `<hmi-image>`.
 *
 * `onLoad` and `onError` receive the event, with `event.detail.src`. Give
 * every image that means something an `alt`, and `alt=""` to one that only
 * decorates. `sources` takes `{ srcset, type, media, sizes }` entries for
 * modern formats and art direction; `crossOrigin`, `referrerPolicy` and
 * `fetchPriority` reach the built-in image. To render the image yourself, pass
 * it as a child: `<Image …><NextImage fill … /></Image>`; the shell still shows
 * the placeholder and the fallback. `fallback` is a child with
 * `slot="fallback"`.
 *
 * @example
 * <Image src="/cover.jpg" alt="Cover" ratio="16/9" radius="large" />
 */
export const Image = createComponent({
    tagName: 'hmi-image',
    elementClass: HmiImage,
    react: React,
    displayName: 'Image',
    events: {
        onLoad: 'hmi-load' as EventName<CustomEvent<ImageLoadDetail>>,
        onError: 'hmi-error' as EventName<CustomEvent<ImageErrorDetail>>,
    },
});
