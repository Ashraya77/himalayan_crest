import { test, expect } from "./fixtures";

test("login, dashboard navigation, and logout", async ({ page, api }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  expect(api.businessReads).toBe(0);
  await page.getByLabel("Email", { exact: true }).fill("operator@example.test");
  await page.getByLabel("Password", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "Operations overview" }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Workspace" })
    .getByRole("button", { name: "Bookings" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Bookings", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ridge trek" })).toHaveCount(0);
});

test("guide and super-admin sessions cannot issue workspace requests", async ({
  page,
  api,
}) => {
  for (const role of ["guide", "super_admin"]) {
    api.role = role;
    await page.goto("/?view=Inquiries");
    await expect(
      page.getByRole("heading", { name: "Admin access required" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Open command palette" }),
    ).toHaveCount(0);
  }
  expect(api.businessReads).toBe(0);
});

test("a workspace authorization failure clears the expired session", async ({
  page,
  api,
}) => {
  api.role = "admin";
  await page.goto("/?view=Bookings");
  await expect(page.getByRole("button", { name: "Ridge trek" })).toBeVisible();
  api.role = null;
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(
    page.getByText("Your session expired. Sign in again."),
  ).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
});

test("pagination, history and column visibility coexist with private search", async ({
  page,
  api,
}) => {
  api.role = "admin";
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?view=Inquiries");
  await expect(
    page.getByRole("button", { name: "First visitor" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("button", { name: "Guest 20" })).toBeVisible();
  await expect(page).toHaveURL(/offset=15/);
  await page.reload();
  await expect(page.getByRole("button", { name: "Guest 20" })).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("button", { name: "First visitor" }),
  ).toBeVisible();
  await page.getByText("Columns", { exact: true }).click();
  await page.getByRole("checkbox", { name: "Status" }).uncheck();
  await expect(page.getByRole("columnheader", { name: "Status" })).toHaveCount(
    0,
  );
  await page
    .getByRole("searchbox", { name: "Search Inquiries" })
    .fill("Guest 20");
  await expect(page.getByRole("button", { name: "Guest 20" })).toBeVisible();
  expect(page.url()).not.toContain("Guest");
  await expect(page.getByText("1–1 of 1")).toBeVisible();
});

test("conversion and inquiry writes use real UI and synchronize cached directories", async ({
  page,
  api,
}) => {
  api.role = "admin";
  await page.goto("/?view=Inquiries");
  await page.getByRole("button", { name: "New inquiry" }).click();
  api.failure = true;
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Customer name").fill("Converted customer");
  await dialog
    .getByLabel("Email", { exact: true })
    .fill("customer@example.test");
  await dialog.getByRole("button", { name: "Create inquiry" }).click();
  await expect(dialog.getByText("Review the customer name.")).toBeVisible();
  await dialog.getByRole("button", { name: "Create inquiry" }).click();
  await expect(page.getByText("Inquiry created")).toBeVisible();
  await page.getByRole("button", { name: "Converted customer" }).click();
  await dialog.getByLabel("Internal notes").fill("Customer responded.");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Inquiry updated")).toBeVisible();
  await page.getByRole("button", { name: "First visitor" }).click();
  await dialog.getByRole("button", { name: "Convert to booking" }).click();
  await dialog.getByRole("button", { name: "Create booking" }).click();
  await expect(page.getByText("Booking HC-002 created")).toBeVisible();
  await page.getByRole("button", { name: "Converted", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "First visitor" }),
  ).toBeVisible();
  expect(
    api.methods.filter(
      (value) => value === "POST /admin/inquiries/lead/convert",
    ),
  ).toHaveLength(1);
});

test("booking confirmation can recover from a conflict and update the list", async ({
  page,
  api,
}) => {
  api.role = "admin";
  await page.goto("/?view=Bookings");
  await page.getByRole("button", { name: "Ridge trek" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Review confirmation" }).click();
  api.failure = true;
  await dialog
    .getByRole("button", { name: "Confirm booking", exact: true })
    .click();
  await dialog.getByRole("button", { name: "Reload booking" }).click();
  await dialog.getByRole("button", { name: "Review confirmation" }).click();
  await dialog
    .getByRole("button", { name: "Confirm booking", exact: true })
    .click();
  await expect(page.getByText("Booking HC-001 confirmed")).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "Confirmed", exact: true }),
  ).toBeVisible();
});

test("staff availability is saved and removed through the existing team detail", async ({
  page,
  api,
}) => {
  api.role = "admin";
  await page.goto("/?view=Team");
  await page.getByRole("button", { name: "Team member" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Availability", { exact: true }).click();
  await dialog.getByLabel("Unavailable from").fill("2027-04-11");
  await dialog.getByLabel("Through").fill("2027-04-14");
  await dialog.getByLabel("Reason (optional)").fill("Training");
  await dialog.getByRole("button", { name: "Add unavailable dates" }).click();
  await expect(dialog.getByText("Training", { exact: true })).toBeVisible();
  page.once("dialog", (native) => native.accept());
  await dialog.getByRole("button", { name: "Remove" }).click();
  await expect(
    dialog.getByText("No unavailable dates recorded."),
  ).toBeVisible();
});

test("charts and read-only departure calendar request bounded data on demand", async ({
  page,
  api,
}) => {
  api.role = "admin";
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Operations overview" }),
  ).toBeVisible();
  expect(api.methods).not.toContain("GET /admin/reports/sales");
  await page.getByText("Inquiry and booking trends", { exact: true }).click();
  await expect(page.getByText(/50% inquiry conversion/)).toBeVisible();
  await expect(page.locator(".recharts-surface").first()).toBeVisible();
  await page
    .getByRole("button", { name: /No departures in the next 30 days/ })
    .click();
  await expect(page).toHaveURL(/mode=calendar/);
  await expect(
    page.getByText("No departures in this date range."),
  ).toBeVisible();
  expect(api.calendarRequests[0].get("limit")).toBe("50");
  expect(api.calendarRequests[0].get("from")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(api.calendarRequests[0].get("to")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

test("command palette supports keyboard use and a mobile trigger", async ({
  page,
  api,
}) => {
  api.role = "admin";
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open command palette" }).click();
  await expect(page.getByRole("combobox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox").fill("Search inquiries");
  await page.getByRole("option", { name: "Search inquiries" }).click();
  await page.getByRole("combobox").fill("First visitor");
  await page.getByRole("option", { name: "First visitor" }).click();
  await expect(
    page.getByRole("dialog").getByText("First visitor", { exact: true }),
  ).toBeVisible();
});
