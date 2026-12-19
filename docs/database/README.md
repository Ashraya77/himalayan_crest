# Himalayan Crest – Database Documentation

Documentation only. Generated from the Prisma schema (`apps/api/prisma/*.prisma`), the 15 migrations, and a read-only inspection of the live local MariaDB catalog (`information_schema`). No data rows were read, and nothing was modified.

| Item | Value |
|---|---|
| Engine | MariaDB **10.11.20** (`mariadb:10.11`, InnoDB, `utf8mb4_unicode_ci`) |
| ORM | Prisma 7.10.1 (`provider = "mysql"`, `@prisma/adapter-mariadb`), multi-file schema |
| Auth | Better Auth 1.7.30 (Prisma adapter) – tables in the `iam_auth` group |
| Tables | **33** application tables (+ `_prisma_migrations`, omitted) |
| Columns | 467 |
| Foreign keys (Refs) | **62** |
| Indexes | **115** non-PK (24 unique, 70 explicit secondary, 21 implicit FK-backing) |
| Enums | **30** (Prisma names; MariaDB stores them as inline per-column `ENUM`s, 36 columns) |
| CHECK constraints | 60 business checks + 11 implicit `json_valid` |
| Triggers | 2 (both on `users`) |
| Multi-tenancy | None. Single business, no tenant/organisation column. |

## Files

- [schema.dbml](schema.dbml) – complete schema.
- [domains/](domains/) – one smaller diagram per domain: `iam_auth`, `workforce`, `catalog`, `reservations`, `trips`, `operations`, `finance`, `content`. Tables from other domains that a domain references appear as **stubs** (id and referenced columns only), grouped as `referenced_from_other_domains`. Only outbound FKs of the domain's tables are drawn.

## Domains (TableGroups)

| Group | Tables |
|---|---|
| `iam_auth` | users, sessions, accounts, verifications, two_factor, account_audit, auth_rate_limits |
| `workforce` | staff_members, staff_availability |
| `catalog` | destinations, trek_packages, itinerary_days, package_images |
| `reservations` | customers, inquiries, bookings, travelers |
| `trips` | trips, staff_assignments |
| `operations` | trip_tasks, permits, trip_updates, trip_incidents |
| `finance` | payments, expenses, staff_payments, trip_advances, trip_advance_returns |
| `content` | media, blog_posts, testimonials, faqs, business_profile |

## Key relationships

- **`users`** is the hub: sessions, accounts, two_factor (1:1), account_audit (actor and target), plus `recorded_by / voided_by / submitted_by / reviewed_by / issued_by / settled_by / completed_by / reported_by / resolved_by / uploaded_by` columns across finance, operations and content (22 FKs to `users`).
- `staff_members.user_id → users.id` is **1:1 and optional** (login account for a guide). A CHECK restricts it to `GUIDE` / `ASSISTANT_GUIDE`.
- `destinations 1─* trek_packages 1─* itinerary_days / package_images`; `itinerary_days` is unique on `(package_id, day_number)`.
- `customers 1─* inquiries`, `customers 1─* bookings`, `inquiries 1─0..1 bookings` (unique `inquiry_id`), `bookings 1─* travelers`, `trek_packages 1─* trips`, `trips 1─* bookings` (nullable `bookings.trip_id`).
- **Many-to-many**: there is no pure junction table. `staff_assignments` (trips ↔ staff_members, carrying role, dates, pay) is the only junction-like entity and has **no unique constraint** on `(trip_id, staff_member_id)`.
- Finance: `payments` self-references (`original_payment_id`, refunds); `expenses` → trips / staff_assignments / trip_advances; `staff_payments` → staff_assignments / expenses; `trip_advance_returns` → trip_advances.
- Operations: `trip_updates.corrects_update_id` self-reference; `permits` → trips and optionally travelers.
- Media: `media` is referenced by destinations, trek_packages, package_images, blog_posts and testimonials.
- Referential actions: all 62 FKs are `ON DELETE RESTRICT`. 56 use `ON UPDATE RESTRICT`; 6 (sessions, accounts, two_factor, account_audit ×2, staff_availability) use `ON UPDATE CASCADE`. There is no cascade delete anywhere.

## Things DBML cannot express (kept in table `Note`s)

- All 60 business `CHECK` constraints (date ranges, positive amounts, void/review audit invariants, `customers_has_contact`, `trips_itinerary_duration_check`, `business_profile_singleton_check`, etc.). The 11 `json_valid` checks are noted on the JSON columns.
- Triggers: `users_cut_off_sessions_on_role_change` (BEFORE UPDATE, advances `sessions_valid_after` when `role` changes) and `users_audit_role_change` (AFTER UPDATE, inserts a `ROLE_CHANGED` row into `account_audit`).
- Generated column `users.super_admin_slot` (`CASE WHEN role='super_admin' THEN 1 END`) with a UNIQUE index, which enforces **at most one super admin**.
- `account_audit_scope_check`: `BUSINESS_OPERATION` rows require operation/resource_type/resource_id and a NULL role; every other action requires a role and none of those three.
- DBML has no inline MariaDB ENUM; enums are shown as shared named enums (Prisma names).

## Discrepancies and observations

Live DB vs migrations vs Prisma: **table names, column names, nullability, enum values, FK targets and referential actions are identical** across all three; all 15 migrations are recorded as finished, none rolled back.

| # | Finding |
|---|---|
| 1 | **Indexes**: live has 21 more indexes than Prisma declares. They are InnoDB's implicit indexes for FK columns lacking one (named `*_fkey`). Prisma-declared indexes (94) all exist. |
| 2 | **CHECK constraints and triggers** exist only in raw SQL migrations; Prisma knows nothing about them. |
| 3 | **JSON** fields are `longtext` + `json_valid()` in MariaDB (not native JSON). |
| 4 | **Booleans** are `tinyint(1)`. |
| 5 | Prisma `String` without `@db` became `varchar(191)` (users.phone/image, sessions.ip_address, accounts.account_id/provider_id/scope, verifications.identifier, auth_rate_limits.key). |
| 6 | `users.super_admin_slot`: Prisma has it as `@ignore` + `dbgenerated()`; migration says `PERSISTENT`, MariaDB reports `STORED GENERATED`. |
| 7 | `updated_at` is `DEFAULT current_timestamp(3)` with no `ON UPDATE`; Prisma `@updatedAt` sets it client-side. Raw SQL updates will not bump it. |
| 8 | Prisma `@@map("user_role")` / `("account_audit_action")` on enums has no counterpart in MariaDB (enums are inline). |
| 9 | `sessions.impersonated_by` (CHAR 36) and `account_audit.resource_id` (polymorphic) have **no FK**. |
| 10 | `two_factor`, `auth_rate_limits`, `trip_advance_returns` have no `created_at/updated_at`; `account_audit` has no `updated_at`. |
| 11 | Migration history: `account_audit.target_id` and `.role` were NOT NULL in the authentication migration and became nullable in `…0009`. The auth-era CHECK `users_super_admin_requires_two_factor` was dropped in `…10000000`; it is absent from the live DB and from the DBML. Four later migrations are data-only. |
| 12 | The baseline migration is an empty marker; no pre-existing tables were found outside Prisma's schema. |
| 13 | Several money columns use different widths: `decimal(14,4)` (customer money), `decimal(12,2)` (staff pay), `decimal(24,2)` (advances / staff payments). `payments.currency` is `char(3)`, with NPR forced to rate 1 by CHECK. |

## Not verified

- Row-level data (intentionally not read). Any app-level invariants not in constraints (e.g. balance checks "under parent locks" in services) are not represented.
- Raw SQL applied outside Prisma migrations after the last migration would show up in the live catalog, and none was found; I did not run `prisma migrate diff`.
- Views, stored procedures and events: the inspection queried tables, constraints, indexes and triggers only.
- Rendering in dbdiagram.io itself (no network UI). Syntax was validated with the official `@dbml/core` parser, which dbdiagram.io uses.

## Importing into dbdiagram.io

1. Open <https://dbdiagram.io/d> and create a new diagram.
2. Paste the contents of `docs/database/schema.dbml` into the editor (or use **Import → From DBML**). Use a file in `domains/` for a smaller diagram.
3. Table groups appear as colour-bordered boxes. The tool may need **Auto-arrange**.
4. The full schema is large (33 tables, 62 refs); on a free account, prefer the domain files if you hit table limits.
