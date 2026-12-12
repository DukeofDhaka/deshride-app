// Shared mode (a Supabase backend configured) before and while connecting:
// nothing may be lost, and a real phone never shows made-up demo drivers.
import { afterEach, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { setClientForTests } from "../lib/backend/client";
import * as store from "../lib/store";

const SPOT = { name: "Dhaka", district: "Dhaka", lat: 23.75, lng: 90.38 };
const TO = { name: "Sylhet", district: "Sylhet", lat: 24.9, lng: 91.87 };

function configureBackend() {
  // Only "is a backend configured" matters here; nothing calls the client.
  setClientForTests({} as SupabaseClient);
}

afterEach(() => {
  store.setRemote(null);
  setClientForTests(null);
});

describe("shared mode before the connection is up", () => {
  it("seeds no demo rides and runs no demo drivers", () => {
    configureBackend();
    store.ensureSeed();
    expect(store.listUpcomingRides()).toEqual([]);
  });

  it("keeps writes in an outbox and sends them in order once connected", async () => {
    configureBackend();
    store.completeSignup("Rina Akter", "01711000000");
    store.createRide({
      from: SPOT,
      to: TO,
      departure: new Date(Date.now() + 2 * 86400000).toISOString(),
      seatsTotal: 3,
      pricePerSeat: 1200,
      car: "Axio",
      luggage: "small",
      rules: []
    });
    expect(store.pendingOutbox()).toBe(2);

    const sent: string[] = [];
    store.setRemote({
      call: async (op, args) => {
        sent.push(op === "upsert_my_profile" ? `${op}:${(args.p as { name: string }).name}` : op);
      },
      refresh: () => {}
    });
    expect(sent).toEqual(["upsert_my_profile:Rina Akter", "create_ride"]);
    expect(store.pendingOutbox()).toBe(0);
  });

  it("keeps no outbox in the on-device demo", () => {
    store.completeSignup("Rina Akter", "01711000000");
    expect(store.pendingOutbox()).toBe(0);
  });
});
