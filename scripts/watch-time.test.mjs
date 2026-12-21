import { test } from "node:test";
import assert from "node:assert/strict";
import { formatTime, parseTime } from "../src/lib/watch-time.ts";

test("manual timestamps accept MM:SS and HH:MM:SS", () => {
  for (const [input, position, display] of [
    ["47:32", 2852, "00:47:32"],
    ["1:25:10", 5110, "01:25:10"],
    ["5:03", 303, "00:05:03"],
    ["00:47:32", 2852, "00:47:32"],
    ["0:0", 0, "00:00:00"],
    ["99:59:59", 359999, "99:59:59"],
  ]) {
    assert.equal(parseTime(input), position);
    assert.equal(formatTime(position), display);
  }
});

test("reject invalid timestamps and out-of-range positions", () => {
  for (const value of ["", "5", "1:2:3:4", "1::02", ":34", "5:", "100:00:00", "60:00",
    "0:60", "0:60:0", "-1:22", "1.5:00", "ab:cd", "1: 2", "+2:00"]) {
    assert.equal(parseTime(value), null, value);
  }
  for (const seconds of [-1, 0.1, NaN, Infinity, 360000]) {
    assert.throws(() => formatTime(seconds), RangeError);
  }
});

test("every supported second round-trips", () => {
  for (let n = 0; n <= 359999; n++) assert.equal(parseTime(formatTime(n)), n);
});
