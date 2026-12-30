/**
 * Type-level checks, enforced by `npm run typecheck`: the real R2 binding fits
 * the worker's read-only bucket type, and that type has no way to write.
 */
import { expectTypeOf, it } from "vitest";
import type { ReadOnlyBucket } from "../src/env";

it("a real R2 bucket binding satisfies the read-only bucket type", () => {
  expectTypeOf<R2Bucket>().toExtend<ReadOnlyBucket>();
});

it("the read-only bucket type has no write methods", () => {
  expectTypeOf<ReadOnlyBucket>().not.toHaveProperty("put");
  expectTypeOf<ReadOnlyBucket>().not.toHaveProperty("delete");
  expectTypeOf<ReadOnlyBucket>().not.toHaveProperty("createMultipartUpload");
  expectTypeOf<ReadOnlyBucket>().not.toHaveProperty("resumeMultipartUpload");
});
