import { describe, it, expect } from "vitest";
import { coachIdentitiesFrom } from "./livekitAdmin";

describe("coachIdentitiesFrom", () => {
  it("returns only coach- identities", async () => {
    const client = { listParticipants: async () => [{ identity: "rider-a" }, { identity: "coach-b" }] };
    expect(await coachIdentitiesFrom(client, "ROOM")).toEqual(["coach-b"]);
  });
  it("returns an empty list when the lookup throws", async () => {
    const client = { listParticipants: async () => { throw new Error("not found"); } };
    expect(await coachIdentitiesFrom(client, "ROOM")).toEqual([]);
  });
});
