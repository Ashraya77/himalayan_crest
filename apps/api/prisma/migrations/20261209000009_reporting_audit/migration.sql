-- AlterTable
ALTER TABLE `account_audit` ADD COLUMN `operation` VARCHAR(64) NULL,
    ADD COLUMN `resource_id` CHAR(36) NULL,
    ADD COLUMN `resource_type` VARCHAR(40) NULL,
    MODIFY `target_id` CHAR(36) NULL,
    MODIFY `action` ENUM('SUPER_ADMIN_BOOTSTRAPPED', 'ACCOUNT_CREATED', 'ACCOUNT_UPDATED', 'PASSWORD_RESET', 'ACCOUNT_DEACTIVATED', 'SESSIONS_REVOKED', 'PASSWORD_CHANGED', 'TWO_FACTOR_ENROLLED', 'BACKUP_CODES_REGENERATED', 'SUPER_ADMIN_RECOVERED', 'ROLE_CHANGED', 'BUSINESS_OPERATION') NOT NULL,
    MODIFY `role` ENUM('super_admin', 'admin', 'guide') NULL;

-- CreateIndex
CREATE INDEX `account_audit_action_created_at_id_idx` ON `account_audit`(`action`, `created_at`, `id`);

-- CreateIndex
CREATE INDEX `bookings_created_at_idx` ON `bookings`(`created_at`);

-- CreateIndex
CREATE INDEX `expenses_expense_date_status_idx` ON `expenses`(`expense_date`, `status`);

-- CreateIndex
CREATE INDEX `inquiries_created_at_idx` ON `inquiries`(`created_at`);

-- CreateIndex
CREATE INDEX `payments_transaction_date_status_idx` ON `payments`(`transaction_date`, `status`);

-- CreateIndex
CREATE INDEX `staff_payments_payment_date_status_idx` ON `staff_payments`(`payment_date`, `status`);

-- CreateIndex
CREATE INDEX `trip_advance_returns_returned_at_status_idx` ON `trip_advance_returns`(`returned_at`, `status`);

-- CreateIndex
CREATE INDEX `trip_advances_issued_at_status_idx` ON `trip_advances`(`issued_at`, `status`);


ALTER TABLE `account_audit`
    ADD CONSTRAINT `account_audit_scope_check` CHECK (
      (`action` = 'BUSINESS_OPERATION'
       AND `role` IS NULL AND `operation` IS NOT NULL
       AND `resource_type` IS NOT NULL AND `resource_id` IS NOT NULL)
      OR
      (`action` <> 'BUSINESS_OPERATION' AND `role` IS NOT NULL
       AND `operation` IS NULL AND `resource_type` IS NULL AND `resource_id` IS NULL)
    );
