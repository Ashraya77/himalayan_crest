-- CreateTable
CREATE TABLE `payments` (
    `id` CHAR(36) NOT NULL,
    `booking_id` CHAR(36) NOT NULL,
    `reference` VARCHAR(40) NOT NULL,
    `type` ENUM('RECEIPT', 'REFUND') NOT NULL,
    `original_payment_id` CHAR(36) NULL,
    `amount` DECIMAL(14, 4) NOT NULL,
    `currency` CHAR(3) NOT NULL,
    `exchange_rate_to_npr` DECIMAL(14, 8) NOT NULL,
    `payment_method` ENUM('CASH', 'BANK_TRANSFER', 'CARD', 'DIGITAL_WALLET', 'OTHER') NOT NULL,
    `transaction_reference` VARCHAR(200) NULL,
    `transaction_date` DATE NOT NULL,
    `notes` TEXT NULL,
    `recorded_by_id` CHAR(36) NOT NULL,
    `status` ENUM('RECORDED', 'VOIDED') NOT NULL DEFAULT 'RECORDED',
    `void_reason` TEXT NULL,
    `voided_at` DATETIME(3) NULL,
    `voided_by_id` CHAR(36) NULL,
    `idempotency_key` CHAR(36) NOT NULL,
    `request_hash` CHAR(64) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `payments_reference_key`(`reference`),
    UNIQUE INDEX `payments_idempotency_key_key`(`idempotency_key`),
    INDEX `payments_booking_id_status_transaction_date_idx`(`booking_id`, `status`, `transaction_date`),
    INDEX `payments_original_payment_id_status_idx`(`original_payment_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `expenses` (
    `id` CHAR(36) NOT NULL,
    `trip_id` CHAR(36) NULL,
    `staff_assignment_id` CHAR(36) NULL,
    `trip_advance_id` CHAR(36) NULL,
    `category` ENUM('ACCOMMODATION', 'FOOD', 'TRANSPORTATION', 'PERMIT', 'EQUIPMENT', 'MEDICAL', 'COMMUNICATION', 'MARKETING', 'OFFICE', 'OTHER') NOT NULL,
    `description` VARCHAR(500) NOT NULL,
    `amount` DECIMAL(14, 4) NOT NULL,
    `currency` CHAR(3) NOT NULL,
    `exchange_rate_to_npr` DECIMAL(14, 8) NOT NULL,
    `expense_date` DATE NOT NULL,
    `receipt_reference` VARCHAR(200) NULL,
    `funding_source` ENUM('COMPANY', 'TRIP_ADVANCE', 'STAFF_PERSONAL') NOT NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'VOIDED') NOT NULL DEFAULT 'PENDING',
    `submitted_by_id` CHAR(36) NOT NULL,
    `reviewed_by_id` CHAR(36) NULL,
    `reviewed_at` DATETIME(3) NULL,
    `rejection_reason` TEXT NULL,
    `void_reason` TEXT NULL,
    `voided_at` DATETIME(3) NULL,
    `voided_by_id` CHAR(36) NULL,
    `notes` TEXT NULL,
    `idempotency_key` CHAR(36) NOT NULL,
    `request_hash` CHAR(64) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `expenses_idempotency_key_key`(`idempotency_key`),
    INDEX `expenses_trip_id_status_expense_date_idx`(`trip_id`, `status`, `expense_date`),
    INDEX `expenses_staff_assignment_id_status_idx`(`staff_assignment_id`, `status`),
    INDEX `expenses_trip_advance_id_status_idx`(`trip_advance_id`, `status`),
    INDEX `expenses_submitted_by_id_expense_date_idx`(`submitted_by_id`, `expense_date`),
    INDEX `expenses_status_category_expense_date_idx`(`status`, `category`, `expense_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `staff_payments` (
    `id` CHAR(36) NOT NULL,
    `staff_assignment_id` CHAR(36) NOT NULL,
    `expense_id` CHAR(36) NULL,
    `reference` VARCHAR(40) NOT NULL,
    `type` ENUM('ADVANCE', 'SETTLEMENT', 'REIMBURSEMENT') NOT NULL,
    `amount` DECIMAL(24, 2) NOT NULL,
    `payment_method` ENUM('CASH', 'BANK_TRANSFER', 'CARD', 'DIGITAL_WALLET', 'OTHER') NOT NULL,
    `payment_date` DATE NOT NULL,
    `transaction_reference` VARCHAR(200) NULL,
    `notes` TEXT NULL,
    `recorded_by_id` CHAR(36) NOT NULL,
    `status` ENUM('RECORDED', 'VOIDED') NOT NULL DEFAULT 'RECORDED',
    `void_reason` TEXT NULL,
    `voided_at` DATETIME(3) NULL,
    `voided_by_id` CHAR(36) NULL,
    `idempotency_key` CHAR(36) NOT NULL,
    `request_hash` CHAR(64) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `staff_payments_reference_key`(`reference`),
    UNIQUE INDEX `staff_payments_idempotency_key_key`(`idempotency_key`),
    INDEX `staff_payments_staff_assignment_id_status_payment_date_idx`(`staff_assignment_id`, `status`, `payment_date`),
    INDEX `staff_payments_expense_id_status_idx`(`expense_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `trip_advances` (
    `id` CHAR(36) NOT NULL,
    `trip_id` CHAR(36) NOT NULL,
    `staff_assignment_id` CHAR(36) NOT NULL,
    `reference` VARCHAR(40) NOT NULL,
    `amount` DECIMAL(24, 2) NOT NULL,
    `issued_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `issued_by_id` CHAR(36) NOT NULL,
    `returned_amount` DECIMAL(24, 2) NOT NULL DEFAULT 0,
    `returned_at` DATETIME(3) NULL,
    `status` ENUM('OPEN', 'SETTLED', 'VOIDED') NOT NULL DEFAULT 'OPEN',
    `settled_at` DATETIME(3) NULL,
    `settled_by_id` CHAR(36) NULL,
    `void_reason` TEXT NULL,
    `voided_at` DATETIME(3) NULL,
    `voided_by_id` CHAR(36) NULL,
    `notes` TEXT NULL,
    `idempotency_key` CHAR(36) NOT NULL,
    `request_hash` CHAR(64) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `trip_advances_reference_key`(`reference`),
    UNIQUE INDEX `trip_advances_idempotency_key_key`(`idempotency_key`),
    INDEX `trip_advances_trip_id_status_idx`(`trip_id`, `status`),
    INDEX `trip_advances_staff_assignment_id_status_idx`(`staff_assignment_id`, `status`),
    INDEX `trip_advances_status_issued_at_idx`(`status`, `issued_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `trip_advance_returns` (
    `id` CHAR(36) NOT NULL,
    `trip_advance_id` CHAR(36) NOT NULL,
    `amount` DECIMAL(24, 2) NOT NULL,
    `returned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `recorded_by_id` CHAR(36) NOT NULL,
    `status` ENUM('RECORDED', 'VOIDED') NOT NULL DEFAULT 'RECORDED',
    `void_reason` TEXT NULL,
    `voided_at` DATETIME(3) NULL,
    `voided_by_id` CHAR(36) NULL,
    `notes` TEXT NULL,
    `idempotency_key` CHAR(36) NOT NULL,
    `request_hash` CHAR(64) NOT NULL,

    UNIQUE INDEX `trip_advance_returns_idempotency_key_key`(`idempotency_key`),
    INDEX `trip_advance_returns_trip_advance_id_status_returned_at_idx`(`trip_advance_id`, `status`, `returned_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_booking_id_fkey` FOREIGN KEY (`booking_id`) REFERENCES `bookings`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_original_payment_id_fkey` FOREIGN KEY (`original_payment_id`) REFERENCES `payments`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_recorded_by_id_fkey` FOREIGN KEY (`recorded_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_voided_by_id_fkey` FOREIGN KEY (`voided_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `expenses` ADD CONSTRAINT `expenses_trip_id_fkey` FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `expenses` ADD CONSTRAINT `expenses_staff_assignment_id_fkey` FOREIGN KEY (`staff_assignment_id`) REFERENCES `staff_assignments`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `expenses` ADD CONSTRAINT `expenses_trip_advance_id_fkey` FOREIGN KEY (`trip_advance_id`) REFERENCES `trip_advances`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `expenses` ADD CONSTRAINT `expenses_submitted_by_id_fkey` FOREIGN KEY (`submitted_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `expenses` ADD CONSTRAINT `expenses_reviewed_by_id_fkey` FOREIGN KEY (`reviewed_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `expenses` ADD CONSTRAINT `expenses_voided_by_id_fkey` FOREIGN KEY (`voided_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `staff_payments` ADD CONSTRAINT `staff_payments_staff_assignment_id_fkey` FOREIGN KEY (`staff_assignment_id`) REFERENCES `staff_assignments`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `staff_payments` ADD CONSTRAINT `staff_payments_expense_id_fkey` FOREIGN KEY (`expense_id`) REFERENCES `expenses`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `staff_payments` ADD CONSTRAINT `staff_payments_recorded_by_id_fkey` FOREIGN KEY (`recorded_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `staff_payments` ADD CONSTRAINT `staff_payments_voided_by_id_fkey` FOREIGN KEY (`voided_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trip_advances` ADD CONSTRAINT `trip_advances_trip_id_fkey` FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trip_advances` ADD CONSTRAINT `trip_advances_staff_assignment_id_fkey` FOREIGN KEY (`staff_assignment_id`) REFERENCES `staff_assignments`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trip_advances` ADD CONSTRAINT `trip_advances_issued_by_id_fkey` FOREIGN KEY (`issued_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trip_advances` ADD CONSTRAINT `trip_advances_settled_by_id_fkey` FOREIGN KEY (`settled_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trip_advances` ADD CONSTRAINT `trip_advances_voided_by_id_fkey` FOREIGN KEY (`voided_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trip_advance_returns` ADD CONSTRAINT `trip_advance_returns_trip_advance_id_fkey` FOREIGN KEY (`trip_advance_id`) REFERENCES `trip_advances`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trip_advance_returns` ADD CONSTRAINT `trip_advance_returns_recorded_by_id_fkey` FOREIGN KEY (`recorded_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trip_advance_returns` ADD CONSTRAINT `trip_advance_returns_voided_by_id_fkey` FOREIGN KEY (`voided_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Financial row invariants. Cross-row balances are checked under parent locks.
ALTER TABLE `payments`
    ADD CONSTRAINT `payments_positive_amount_check` CHECK (
        `amount` > 0
    ),
    ADD CONSTRAINT `payments_exchange_rate_check` CHECK (
        `exchange_rate_to_npr` > 0 AND (`currency` <> 'NPR' OR `exchange_rate_to_npr` = 1)
    ),
    ADD CONSTRAINT `payments_refund_source_check` CHECK (
        (`type` = 'REFUND') = (`original_payment_id` IS NOT NULL) AND (`original_payment_id` IS NULL OR `original_payment_id` <> `id`)
    ),
    ADD CONSTRAINT `payments_void_audit_check` CHECK (
        (`status` = 'VOIDED') = (`voided_at` IS NOT NULL) AND (`voided_at` IS NULL) = (`voided_by_id` IS NULL) AND (`voided_at` IS NULL) = (`void_reason` IS NULL)
    );

ALTER TABLE `expenses`
    ADD CONSTRAINT `expenses_positive_amount_check` CHECK (
        `amount` > 0
    ),
    ADD CONSTRAINT `expenses_exchange_rate_check` CHECK (
        `exchange_rate_to_npr` > 0 AND (`currency` <> 'NPR' OR `exchange_rate_to_npr` = 1)
    ),
    ADD CONSTRAINT `expenses_funding_links_check` CHECK (
        (`funding_source` = 'TRIP_ADVANCE') = (`trip_advance_id` IS NOT NULL) AND (`funding_source` = 'COMPANY' OR `staff_assignment_id` IS NOT NULL) AND (`staff_assignment_id` IS NULL OR `trip_id` IS NOT NULL)
    ),
    ADD CONSTRAINT `expenses_review_audit_check` CHECK (
        (`reviewed_by_id` IS NULL) = (`reviewed_at` IS NULL) AND (`status` NOT IN ('APPROVED', 'REJECTED') OR `reviewed_by_id` IS NOT NULL) AND (`status` <> 'REJECTED' OR `rejection_reason` IS NOT NULL)
    ),
    ADD CONSTRAINT `expenses_void_audit_check` CHECK (
        (`status` = 'VOIDED') = (`voided_at` IS NOT NULL) AND (`voided_at` IS NULL) = (`voided_by_id` IS NULL) AND (`voided_at` IS NULL) = (`void_reason` IS NULL)
    );

ALTER TABLE `staff_payments`
    ADD CONSTRAINT `staff_payments_positive_amount_check` CHECK (
        `amount` > 0
    ),
    ADD CONSTRAINT `staff_payments_expense_link_check` CHECK (
        (`type` = 'REIMBURSEMENT') = (`expense_id` IS NOT NULL)
    ),
    ADD CONSTRAINT `staff_payments_void_audit_check` CHECK (
        (`status` = 'VOIDED') = (`voided_at` IS NOT NULL) AND (`voided_at` IS NULL) = (`voided_by_id` IS NULL) AND (`voided_at` IS NULL) = (`void_reason` IS NULL)
    );

ALTER TABLE `trip_advances`
    ADD CONSTRAINT `trip_advances_balance_values_check` CHECK (
        `amount` > 0 AND `returned_amount` >= 0 AND `returned_amount` <= `amount` AND (`returned_amount` = 0) = (`returned_at` IS NULL)
    ),
    ADD CONSTRAINT `trip_advances_settlement_audit_check` CHECK (
        (`status` = 'SETTLED') = (`settled_at` IS NOT NULL) AND (`settled_at` IS NULL) = (`settled_by_id` IS NULL)
    ),
    ADD CONSTRAINT `trip_advances_void_audit_check` CHECK (
        (`status` = 'VOIDED') = (`voided_at` IS NOT NULL) AND (`voided_at` IS NULL) = (`voided_by_id` IS NULL) AND (`voided_at` IS NULL) = (`void_reason` IS NULL)
    );

ALTER TABLE `trip_advance_returns`
    ADD CONSTRAINT `trip_advance_returns_positive_amount_check` CHECK (
        `amount` > 0
    ),
    ADD CONSTRAINT `trip_advance_returns_void_audit_check` CHECK (
        (`status` = 'VOIDED') = (`voided_at` IS NOT NULL) AND (`voided_at` IS NULL) = (`voided_by_id` IS NULL) AND (`voided_at` IS NULL) = (`void_reason` IS NULL)
    );
