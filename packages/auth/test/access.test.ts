import { describe, expect, it } from "vitest";

import * as entry from "../src";
import { ACCESS, accessRefusal, DOOR, type Door, doorOpen, parseAccess } from "../src/access";

const doors = Object.values(DOOR);

describe("the access of a running product", () => {
  it("an absent or unknown access is closed", () => {
    for (const raw of [undefined, null, "", "  ", "opened", "true", "1", "closed"]) {
      expect(parseAccess(raw)).toBe(ACCESS.closed);
    }
    expect(parseAccess(" Invitation ")).toBe(ACCESS.invitation);
    expect(parseAccess("open")).toBe(ACCESS.open);
  });

  it("closed opens no door", () => {
    expect(doors).toHaveLength(12);
    expect(doors.filter((door) => doorOpen(ACCESS.closed, door))).toEqual([]);
  });

  it("invitation opens every door but public sign-up", () => {
    expect(doors.filter((door) => !doorOpen(ACCESS.invitation, door))).toEqual([DOOR.signUp]);
  });

  it("a door outside the set stays shut by invitation", () => {
    for (const door of ["signUp", "register", "", undefined]) {
      expect(doorOpen(ACCESS.invitation, door as Door), String(door)).toBe(false);
    }
  });

  it("open opens every door", () => {
    expect(doors.filter((door) => !doorOpen(ACCESS.open, door))).toEqual([]);
  });

  it("the refusal is a 403 problem ACCESS_CLOSED without Retry-After", async () => {
    const refusal = accessRefusal();
    const response = Response.json(refusal.body, { status: refusal.status, headers: refusal.headers });
    expect(response.status).toBe(403);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.has("retry-after")).toBe(false);
    expect(await response.json()).toMatchObject({ status: 403, code: "ACCESS_CLOSED" });
  });

  it("the access names are exported from the package entry", () => {
    expect(entry).toMatchObject({ ACCESS, DOOR, parseAccess, doorOpen, accessRefusal });
  });
});
