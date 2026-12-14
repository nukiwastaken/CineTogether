import test from "node:test";
import assert from "node:assert/strict";
import {accountLogin, accountHandle, profileLabel, parseLabel} from "../src/lib/account-name.ts";

test("nickname registration, case-insensitive sign-in and display", () => {
  const email = accountLogin(" @Nukizy ", true);
  assert.equal(accountLogin("nukizy", false), email);
  assert.equal(accountHandle(email), "nukizy");
  const label = profileLabel("Никита", email);
  assert.deepEqual(parseLabel(label), { name: "Никита", username: "nukizy" });
  assert.equal(parseLabel(profileLabel("Другое имя", email)).username, "nukizy");
  for (const bad of ["AB", "привет", "a@b.ru", "name space", "x".repeat(21)]) {
    assert.throws(() => accountLogin(bad, true));
  }
});
test("existing logins and profiles remain readable", () => {
  assert.equal(accountLogin("USER@example.org", false), "user@example.org");
  assert.equal(profileLabel("Имя", "user@example.org"), "Имя");
  assert.equal(parseLabel("Имя").username, undefined);
});
