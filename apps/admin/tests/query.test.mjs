import test from "node:test";
import assert from "node:assert/strict";
import { MutationObserver, QueryObserver } from "@tanstack/react-query";
import {
  createQueryClient,
  createScope,
  retryRead,
} from "../src/operations/query/client.ts";
import { keys } from "../src/operations/query/keys.ts";
import { listOptions, queries } from "../src/operations/query/options.ts";
import {
  bookingMutation,
  inquiryMutation,
  travelerMutation,
  periodMutation,
} from "../src/operations/query/mutations.ts";
import { sessionOptions } from "../src/operations/query/session.ts";
import { RequestError } from "../src/operations/api.ts";

globalThis.window = { location: { hostname: "localhost" } };
function setup(t, fetch, denied) {
  t.mock.method(globalThis, "fetch", fetch);
  const client = createQueryClient(denied);
  t.after(() => client.clear());
  return client;
}
function write(client, options, input) {
  const observer = new MutationObserver(client, options);
  return observer.mutate(input);
}
test("session strips credentials and a missing session never retries", async (t) => {
  let calls = 0;
  const c = setup(t, async (url, init) => {
    assert.match(url, /auth\/get-session$/);
    assert.equal(init.credentials, "include");
    assert.equal(init.cache, "no-store");
    if (++calls === 1)
      return Response.json({
        session: { token: "private" },
        user: { role: "admin", id: "a", token: "private" },
      });
    return new Response(null, { status: 401 });
  });
  const user = await c.fetchQuery(sessionOptions);
  assert.equal(user.id, "a");
  assert.doesNotMatch(JSON.stringify(c.getQueryData(keys.session)), /private/);
  assert.equal(await c.fetchQuery({ ...sessionOptions, staleTime: 0 }), null);
  assert.equal(calls, 2);
});
test("authorization failures end a workspace, writes never retry and only transient reads retry once", async (t) => {
  const denied = [];
  let calls = 0;
  const c = setup(
    t,
    async () => new Response(null, { status: ++calls === 1 ? 401 : 403 }),
    (code) => denied.push(code),
  );
  await assert.rejects(c.fetchQuery(queries.inquiry("a")), RequestError);
  await assert.rejects(
    write(c, inquiryMutation(c), { body: { fullName: "A" } }),
    RequestError,
  );
  assert.deepEqual(denied, [401, 403]);
  assert.equal(calls, 2);
  for (const code of [0, 400, 401, 403, 404, 409, 422, 429])
    assert.equal(retryRead(0, new RequestError(code, "")), false);
  assert.ok(retryRead(0, new RequestError(503, "")));
  assert.equal(retryRead(1, new RequestError(503, "")), false);
});
test("concurrent reads share one request and cache re-entry stays fresh", async (t) => {
  let calls = 0;
  const c = setup(t, async (url) => {
    calls++;
    const params = new URL(url).searchParams;
    assert.equal(params.get("queue"), "overdue");
    assert.equal(params.get("search"), "a+b");
    assert.ok(!params.has("sort"));
    return Response.json({ total: 0, inquiries: [] });
  });
  const options = listOptions("Inquiries", {
    filter: "overdue",
    search: "a+b",
  });
  await Promise.all([c.fetchQuery(options), c.fetchQuery(options)]);
  await c.fetchQuery(options);
  assert.equal(calls, 1);
});
test("only page changes keep rows, superseded requests are aborted", async (t) => {
  const signals = [];
  const c = setup(
    t,
    (_url, { signal }) =>
      new Promise((_, reject) => {
        signals.push(signal);
        signal.addEventListener("abort", () => reject(signal.reason));
      }),
  );
  const first = listOptions("Departures", { filter: "upcoming" });
  c.setQueryData(first.queryKey, { total: 16, trips: [{ id: "a" }] });
  const observer = new QueryObserver(c, first);
  const off = observer.subscribe(() => {});
  t.after(off);
  observer.setOptions(
    listOptions("Departures", { filter: "upcoming", offset: 15 }),
  );
  assert.ok(observer.getCurrentResult().isPlaceholderData);
  assert.equal(observer.getCurrentResult().data.trips[0].id, "a");
  observer.setOptions(
    listOptions("Departures", { filter: "upcoming", search: "new" }),
  );
  assert.ok(signals[0].aborted);
  assert.equal(observer.getCurrentResult().data, undefined);
  observer.setOptions(listOptions("Departures", { filter: "PLANNED" }));
  assert.equal(observer.getCurrentResult().data, undefined);
});
test("inquiry creation and status edits update detail and invalidate only inquiry lists", async (t) => {
  const methods = [];
  const c = setup(t, async (_url, init) => {
    methods.push(init.method);
    return Response.json({
      inquiry: { id: "one", status: JSON.parse(init.body).status ?? "NEW" },
    });
  });
  const lists = [
    listOptions("Inquiries", { filter: "open", limit: 1 }),
    listOptions("Inquiries", { search: "A" }),
    listOptions("Inquiries", { filter: "overdue", limit: 4 }),
  ];
  c.setQueryData(keys.operations, { activeTrips: 2 });
  for (const input of [
    { body: { fullName: "A" } },
    { id: "one", body: { status: "CLOSED" } },
  ]) {
    for (const o of lists) c.setQueryData(o.queryKey, { total: 0 });
    await write(c, inquiryMutation(c), input);
    for (const o of lists) assert.ok(c.getQueryState(o.queryKey).isInvalidated);
    assert.equal(c.getQueryState(keys.operations).isInvalidated, false);
    assert.equal(
      c.getQueryData(keys.inquiry("one")).inquiry.status,
      input.body.status ?? "NEW",
    );
  }
  assert.deepEqual(methods, ["POST", "PATCH"]);
});
test("confirmation sends the reviewed version and refreshes linked records", async (t) => {
  const booking = {
    id: "one",
    tripId: "trip",
    updatedAt: "version",
    status: "CONFIRMED",
  };
  const c = setup(t, async (url, init) => {
    assert.match(url, /bookings\/one\/confirm$/);
    assert.deepEqual(JSON.parse(init.body), { expectedUpdatedAt: "version" });
    return Response.json({ booking });
  });
  const targets = [
    keys.operations,
    keys.finance("one"),
    keys.linked("trip"),
    keys.trip("trip"),
    listOptions("Bookings", { filter: "PENDING" }).queryKey,
  ];
  for (const key of [...targets, keys.linked("other")]) c.setQueryData(key, {});
  await write(c, bookingMutation(c), booking);
  for (const key of targets) assert.ok(c.getQueryState(key).isInvalidated);
  assert.equal(c.getQueryState(keys.linked("other")).isInvalidated, false);
  assert.deepEqual(c.getQueryData(keys.booking("one")), { booking });
});
test("failed optimistic traveler rename rolls back", async (t) => {
  const key = keys.travelers("a");
  const before = { travelers: [{ id: "t", fullName: "Before" }] };
  let observed;
  const c = setup(t, async () => {
    observed = c.getQueryData(key).travelers[0].fullName;
    return new Response(null, { status: 409 });
  });
  c.setQueryData(key, before);
  await assert.rejects(
    write(c, travelerMutation(c, "a"), { id: "t", fullName: "After" }),
    RequestError,
  );
  assert.equal(observed, "After");
  assert.deepEqual(c.getQueryData(key), before);
});
test("availability removal handles 204 and targets only the selected staff member", async (t) => {
  const c = setup(t, async (url, init) => {
    assert.match(url, /staff\/a\/availability\/range$/);
    assert.equal(init.method, "DELETE");
    return new Response(null, { status: 204 });
  });
  for (const id of ["a", "b"])
    c.setQueryData(keys.availability(id), { availability: [] });
  await write(c, periodMutation(c, "a"), { remove: "range" });
  assert.ok(c.getQueryState(keys.availability("a")).isInvalidated);
  assert.equal(c.getQueryState(keys.availability("b")).isInvalidated, false);
});
test("workspace disposal clears private queries, mutations and late denial callbacks", async () => {
  const first = createScope(),
    second = createScope();
  let denied = 0;
  const dispose = first.mount(() => denied++);
  const key = keys.customer("same");
  first.client.setQueryData(key, { id: "private" });
  assert.equal(second.client.getQueryData(key), undefined);
  const pending = Promise.withResolvers();
  const operation = write(
    first.client,
    { mutationFn: () => pending.promise },
    {},
  );
  dispose();
  await Promise.resolve();
  assert.equal(first.client.getQueryData(key), undefined);
  assert.equal(first.client.getMutationCache().getAll().length, 0);
  pending.reject(new RequestError(403, ""));
  await assert.rejects(operation);
  assert.equal(denied, 0);
  second.client.clear();
});

test("a version conflict retains the draft's source and forces a fresh read on reopen", async (t) => {
  const c = setup(t, async (_url, init) =>
    init.method === "PATCH"
      ? new Response(null, { status: 409 })
      : Response.json({ inquiry: { id: "a", updatedAt: "new" } }),
  );
  const detail = queries.inquiry("a");
  c.setQueryData(detail.queryKey, { inquiry: { id: "a", updatedAt: "old" } });
  await assert.rejects(
    write(c, inquiryMutation(c), {
      id: "a",
      body: { expectedUpdatedAt: "old", notes: "edit" },
    }),
    RequestError,
  );
  assert.equal(c.getQueryData(detail.queryKey).inquiry.updatedAt, "old");
  assert.equal((await c.fetchQuery(detail)).inquiry.updatedAt, "new");
});

test("a late write cannot repopulate a signed-out workspace", async (t) => {
  const scope = createScope();
  const dispose = scope.mount();
  const response = Promise.withResolvers();
  const sent = Promise.withResolvers();
  t.mock.method(globalThis, "fetch", (_url, options) => {
    assert.equal(options.credentials, "include");
    assert.equal(
      new Headers(options.headers).get("content-type"),
      "application/json",
    );
    sent.resolve();
    return response.promise;
  });
  const { client } = scope;
  const operation = write(client, inquiryMutation(client), {
    body: { fullName: "A", source: "EMAIL" },
  });
  await sent.promise;
  dispose();
  await Promise.resolve();
  response.resolve(Response.json({ inquiry: { id: "a" } }, { status: 201 }));
  await operation;
  assert.equal(client.getQueryData(keys.inquiry("a")), undefined);
});

test("generated directories keep the configured API origin and supported filters", async (t) => {
  const previous = process.env.NEXT_PUBLIC_API_URL;
  process.env.NEXT_PUBLIC_API_URL = "https://api.example.test/api/v1/";
  t.after(() => {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = previous;
  });
  const seen = [];
  const client = setup(t, async (url, options) => {
    seen.push(new URL(url));
    assert.equal(options.credentials, "include");
    return Response.json({ total: 0 });
  });
  await client.fetchQuery(
    listOptions("Departures", { filter: "upcoming", search: "a + b" }),
  );
  await client.fetchQuery(listOptions("Team", { filter: "INACTIVE" }));
  assert.equal(seen[0].origin, "https://api.example.test");
  assert.equal(seen[0].pathname, "/api/v1/admin/trips");
  assert.equal(seen[0].searchParams.get("period"), "upcoming");
  assert.equal(seen[0].searchParams.get("search"), "a + b");
  assert.equal(seen[1].pathname, "/api/v1/staff");
  assert.equal(seen[1].searchParams.get("isActive"), "false");
});
