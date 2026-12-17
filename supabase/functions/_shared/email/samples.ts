// The shape of the sample files (*.samples.ts) that the preview (tools/email-preview.mjs) and the shared tests
// (email.test.ts) read: each group of emails lists its own samples, made-up data only, so groups can be added side by
// side without touching a shared list.

import type { Rendered } from "./theme.ts";

export type Sample = {
  /** File name of the preview, for example invite-staff-en. */
  name: string;
  render: (assetBase: string) => Rendered;
};
