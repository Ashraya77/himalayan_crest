import {
  inquirySchema,
  availabilitySchema,
} from "../src/operations/forms/schemas.ts";
import assert from "node:assert/strict";
import test from "node:test";
import {
  changes,
  localInput,
  followUp,
  transitions,
} from "../src/operations/model.ts";
const item = {
  id: "test",
  fullName: "Example",
  source: "EMAIL",
  status: "NEW",
  email: "example@example.org",
  phone: null,
  notes: null,
  preferredStartDate: null,
  preferredEndDate: null,
  packageId: "b98fd2ac-2765-4df9-9c94-75d5cc9fc479",
  groupSize: 2,
  nextFollowUpAt: "2027-01-01T00:10:11.345Z",
};
function input(extra = {}) {
  const values = {
    ...item,
    nextFollowUpAt: localInput(item.nextFollowUpAt),
    ...extra,
  };
  return inquirySchema.parse(
    Object.fromEntries(
      Object.entries(values).map(([k, v]) => [k, String(v ?? "")]),
    ),
  );
}
test("Nepal midnight crosses the UTC date boundary", () => {
  assert.equal(localInput("2026-12-31T18:15:00Z"), "2027-01-01T00:00");
  assert.equal(followUp("2027-01-01T00:00"), "2026-12-31T18:15:00.000Z");
});
test("creation includes source, no status or id", () => {
  const created = changes(input());
  assert.equal(created.source, "EMAIL");
  assert.equal(created.groupSize, 2);
  assert.ok(!("id" in created || "status" in created));
});
test("patch omits unchanged instants including seconds, immutable fields, and unrelated values", () => {
  assert.deepEqual(
    changes(input({ notes: " new ", status: "LOST", source: "OTHER" }), item),
    {
      notes: "new",
    },
  );
});
test("clearing a follow-up writes null", () => {
  assert.deepEqual(changes(input({ nextFollowUpAt: "" }), item), {
    nextFollowUpAt: null,
  });
});
test("requires a contact and validates phone length", () => {
  assert.throws(() => changes(input({ email: "" })));
  assert.throws(() => changes(input({ phone: "123" })));
  assert.equal(
    changes(input({ phone: "+977 9800000000", email: "" })).email,
    null,
  );
});
test("converted inquiries stay read-only and closed leads can reopen", () => {
  assert.deepEqual(transitions.CONVERTED, []);
  assert.deepEqual(transitions.CLOSED, ["NEW"]);
  assert.deepEqual(transitions.LOST, ["NEW"]);
});
test("preferred dates stay calendar dates and can be cleared", () => {
  const dates = {
    preferredStartDate: "2027-04-11",
    preferredEndDate: "2027-04-14",
  };
  assert.deepEqual(changes(input(dates), item), dates);
  assert.deepEqual(changes(input(), { ...item, ...dates }), {
    preferredStartDate: null,
    preferredEndDate: null,
  });
  assert.throws(() =>
    changes(input({ ...dates, preferredEndDate: "2027-04-10" }), item),
  );
});

test("availability validates ordering and calendar dates", () => {
  const values = { startDate: "2027-04-01", endDate: "2027-04-02", reason: "" };
  assert.ok(availabilitySchema.safeParse(values).success);
  assert.equal(
    availabilitySchema.safeParse({ ...values, endDate: "2027-03-31" }).success,
    false,
  );
  assert.equal(
    availabilitySchema.safeParse({ ...values, endDate: "2027-04-31" }).success,
    false,
  );
});
