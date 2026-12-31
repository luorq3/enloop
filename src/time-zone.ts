import { z } from "zod";

export const timeZoneSchema = z.string().max(100).refine((zone) => {
  // Fixed offsets cannot follow seasonal changes in the account's region.
  if (/^[+-]/.test(zone)) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch (error) {
    if (error instanceof RangeError) return false;
    throw error;
  }
}, "Choose a valid IANA time zone.");

export function formatAccountDate(instant: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone, dateStyle: "full" }).format(instant);
}
