import test from "node:test";
import assert from "node:assert/strict";
import {accountLogin} from "../src/lib/account-name.ts";

test("nickname registration, case-insensitive sign-in and display", () => {
  assert.equal(accountLogin(" @Nukizy "), "nukizy");
  for (const bad of ["AB", "привет", "a@b.ru", "name space", "x".repeat(21)]) {
    assert.throws(() => accountLogin(bad));
  }
});
