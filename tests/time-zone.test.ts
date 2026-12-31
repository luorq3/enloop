import { expect, it } from "vitest";
import { formatAccountDate, timeZoneSchema } from "../src/time-zone";

it.each(["", "Moon/Sea", "+08:00", "not a zone", null, 42])(
  "rejects unsupported account time zone %j",
  (value) => expect(timeZoneSchema.safeParse(value).success).toBe(false),
);

it("uses the account date across the year boundary", () => {
  const instant = new Date("2026-12-31T16:00:00Z");
  expect(formatAccountDate(instant, "Asia/Shanghai")).toBe("Friday, January 1, 2027");
  expect(formatAccountDate(instant, "UTC")).toBe("Thursday, December 31, 2026");
});
