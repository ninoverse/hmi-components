import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    type FileUploadChangeDetail,
    type FileUploadRejectDetail,
    HmiFileUpload,
} from './file-upload.js';

export type {
    FileDescriptor,
    FileUploadChangeDetail,
    FileUploadRejectDetail,
    FileUploadRejectReason,
} from './file-upload.js';

/**
 * React wrapper for `<hmi-file-upload>`.
 *
 * `onChange` receives the event: read `event.detail.value`, the selection as
 * serialisable descriptors. The real `File`s are `ref.current.files`.
 * `onReject` receives the files left out and why, as `event.detail`; call
 * `event.preventDefault()` to show your own message instead of the field's.
 *
 * @example
 * <FileUpload label="Attachments" multiple accept="image/*" onChange={(e) => setFiles(e.detail.value)} />
 */
export const FileUpload = createComponent({
    tagName: 'hmi-file-upload',
    elementClass: HmiFileUpload,
    react: React,
    displayName: 'FileUpload',
    events: {
        onChange: 'hmi-change' as EventName<
            CustomEvent<FileUploadChangeDetail>
        >,
        onReject: 'hmi-reject' as EventName<
            CustomEvent<FileUploadRejectDetail>
        >,
    },
});
