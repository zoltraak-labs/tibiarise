import assert from "node:assert/strict";
import test from "node:test";
import { formatInstallerSize } from "./companion-download";

test("the installer size is shown in whole megabytes", () => {
  assert.equal(formatInstallerSize(17_213_437), "16 MB");
  assert.equal(formatInstallerSize(52_428_800), "50 MB");
});
