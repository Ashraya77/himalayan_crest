import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { delay, http, HttpResponse } from "msw";
import { test, expect, vi } from "vitest";
import Access from "../../src/operations/Access";
import Directory from "../../src/operations/Directory";
import InquiryPanel from "../../src/operations/InquiryForm";
import { RequestError } from "../../src/operations/api";
import { createQueryClient } from "../../src/operations/query/client";
import { queries } from "../../src/operations/query/options";
import { server } from "./setup";

const api = "http://localhost:4000/api/v1";
const inquiries = api + "/admin/inquiries";
const renderQuery = (node: React.ReactNode, client = new QueryClient()) =>
  render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);

test("field validation precedes writes, and API field errors stay associated with inputs", async () => {
  let writes = 0;
  server.use(
    http.get(api + "/admin/packages", () =>
      HttpResponse.json({ packages: [], total: 0 }),
    ),
    http.post(inquiries, () => {
      writes++;
      return HttpResponse.json(
        [{ field: "fullName", message: "Use the full customer name." }],
        { status: 400 },
      );
    }),
  );
  const user = userEvent.setup();
  renderQuery(
    <InquiryPanel
      busy={false}
      dirty={false}
      setDirty={() => {}}
      done={() => {}}
    />,
  );
  await user.click(screen.getByRole("button", { name: "Create inquiry" }));
  expect(await screen.findByText("Enter a name.")).toBeTruthy();
  expect(writes).toBe(0);
  await user.type(screen.getByLabelText("Customer name"), "Ada");
  await user.type(screen.getByLabelText("Email"), "ada@example.test");
  await user.click(screen.getByRole("button", { name: "Create inquiry" }));
  const issue = await screen.findByText("Use the full customer name.");
  expect(
    screen
      .getByRole("textbox", { name: /Customer name/ })
      .getAttribute("aria-describedby"),
  ).toBe(issue.id);
  expect(writes).toBe(1);
});

test("directory shows loading and empty states, and filter changes update URL state", async () => {
  server.use(
    http.get(inquiries, async () => {
      await delay(150);
      return HttpResponse.json({ inquiries: [], total: 0 });
    }),
  );
  const onUrlUpdate = vi.fn();
  renderQuery(
    <NuqsTestingAdapter
      searchParams="?view=Inquiries&offset=15"
      onUrlUpdate={onUrlUpdate}
      hasMemory
    >
      <Directory page="Inquiries" open={() => {}} />
    </NuqsTestingAdapter>,
  );
  expect(screen.getByRole("status", { name: "Loading" })).toBeTruthy();
  expect(await screen.findByText("This page is empty.")).toBeTruthy();
  await userEvent.setup().click(screen.getByRole("button", { name: /^Open$/ }));
  expect(await screen.findByText("No matching records.")).toBeTruthy();
  await waitFor(() =>
    expect(onUrlUpdate.mock.calls.at(-1)?.[0].searchParams.get("filter")).toBe(
      "open",
    ),
  );
});

test("a guide session cannot mount the workspace or load business data", async () => {
  const businessRead = vi.fn();
  server.use(
    http.get(api + "/auth/get-session", () =>
      HttpResponse.json({
        user: { id: "g", email: "guide@example.test", role: "guide" },
      }),
    ),
    http.get(inquiries, () => {
      businessRead();
      return HttpResponse.json({});
    }),
  );
  renderQuery(<Access />);
  expect(
    await screen.findByRole("heading", { name: "Admin access required" }),
  ).toBeTruthy();
  expect(businessRead).not.toHaveBeenCalled();
});

test("MSW authorization and network errors follow the real query retry policy", async () => {
  const denied = vi.fn();
  const client = createQueryClient(denied);
  const path = inquiries + "/a";
  server.use(http.get(path, () => HttpResponse.json({}, { status: 403 })));
  await expect(client.fetchQuery(queries.inquiry("a"))).rejects.toBeInstanceOf(
    RequestError,
  );
  expect(denied).toHaveBeenCalledExactlyOnceWith(403);
  let reads = 0;
  server.use(
    http.get(path, () => {
      reads++;
      return reads === 1
        ? HttpResponse.error()
        : HttpResponse.json({ inquiry: { id: "a" } });
    }),
  );
  await expect(
    client.fetchQuery({ ...queries.inquiry("a"), retryDelay: 0 }),
  ).resolves.toMatchObject({ inquiry: { id: "a" } });
  expect(reads).toBe(2);
  client.clear();
});
