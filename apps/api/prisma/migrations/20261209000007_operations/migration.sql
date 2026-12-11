-- CreateTable
CREATE TABLE `trip_tasks` (
    `id` CHAR(36) NOT NULL,
    `trip_id` CHAR(36) NOT NULL,
    `template_key` VARCHAR(40) NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `category` ENUM('DOCUMENTATION', 'PERMITS', 'ACCOMMODATION', 'TRANSPORTATION', 'EQUIPMENT', 'FINANCE', 'BRIEFING', 'SAFETY', 'OTHER') NOT NULL,
    `status` ENUM('PENDING', 'COMPLETED', 'NOT_APPLICABLE') NOT NULL DEFAULT 'PENDING',
    `is_required` BOOLEAN NOT NULL DEFAULT true,
    `assigned_staff_assignment_id` CHAR(36) NULL,
    `due_date` DATE NULL,
    `completed_at` DATETIME(3) NULL,
    `completed_by_id` CHAR(36) NULL,
    `not_applicable_reason` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `trip_tasks_trip_id_status_is_required_idx`(`trip_id`, `status`, `is_required`),
    INDEX `trip_tasks_assigned_staff_assignment_id_status_idx`(`assigned_staff_assignment_id`, `status`),
    UNIQUE INDEX `trip_tasks_trip_id_template_key_key`(`trip_id`, `template_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `permits` (
    `id` CHAR(36) NOT NULL,
    `trip_id` CHAR(36) NOT NULL,
    `traveler_id` CHAR(36) NULL,
    `name` VARCHAR(200) NOT NULL,
    `permit_number` VARCHAR(100) NULL,
    `issuing_authority` VARCHAR(200) NULL,
    `status` ENUM('REQUIRED', 'PROCESSING', 'ISSUED', 'EXPIRED', 'CANCELLED', 'NOT_REQUIRED') NOT NULL DEFAULT 'REQUIRED',
    `issued_at` DATE NULL,
    `valid_from` DATE NULL,
    `valid_until` DATE NULL,
    `document_reference` VARCHAR(500) NULL,
    `notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `permits_trip_id_status_valid_until_idx`(`trip_id`, `status`, `valid_until`),
    INDEX `permits_traveler_id_idx`(`traveler_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `trip_updates` (
    `id` CHAR(36) NOT NULL,
    `trip_id` CHAR(36) NOT NULL,
    `staff_assignment_id` CHAR(36) NOT NULL,
    `corrects_update_id` CHAR(36) NULL,
    `day_number` INTEGER NULL,
    `location` VARCHAR(200) NULL,
    `title` VARCHAR(200) NOT NULL,
    `message` TEXT NOT NULL,
    `status` ENUM('ON_TRACK', 'DELAYED', 'ROUTE_CHANGED', 'COMPLETED', 'OTHER') NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `trip_updates_trip_id_created_at_idx`(`trip_id`, `created_at`),
    INDEX `trip_updates_staff_assignment_id_created_at_idx`(`staff_assignment_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `trip_incidents` (
    `id` CHAR(36) NOT NULL,
    `trip_id` CHAR(36) NOT NULL,
    `staff_assignment_id` CHAR(36) NULL,
    `reported_by_id` CHAR(36) NOT NULL,
    `category` ENUM('MEDICAL', 'INJURY', 'WEATHER', 'TRANSPORTATION', 'EQUIPMENT', 'MISSING_PERSON', 'ROUTE_DISRUPTION', 'OTHER') NOT NULL,
    `severity` ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NOT NULL,
    `location` VARCHAR(200) NULL,
    `occurred_at` DATETIME(3) NOT NULL,
    `status` ENUM('OPEN', 'RESOLVED') NOT NULL DEFAULT 'OPEN',
    `resolution_notes` TEXT NULL,
    `resolved_at` DATETIME(3) NULL,
    `resolved_by_id` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `trip_incidents_trip_id_status_severity_occurred_at_idx`(`trip_id`, `status`, `severity`, `occurred_at`),
    INDEX `trip_incidents_reported_by_id_occurred_at_idx`(`reported_by_id`, `occurred_at`),
    INDEX `trip_incidents_status_severity_category_occurred_at_idx`(`status`, `severity`, `category`, `occurred_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `trip_tasks` ADD CONSTRAINT `trip_tasks_trip_id_fkey` FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trip_tasks` ADD CONSTRAINT `trip_tasks_assigned_staff_assignment_id_fkey` FOREIGN KEY (`assigned_staff_assignment_id`) REFERENCES `staff_assignments`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trip_tasks` ADD CONSTRAINT `trip_tasks_completed_by_id_fkey` FOREIGN KEY (`completed_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `permits` ADD CONSTRAINT `permits_trip_id_fkey` FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `permits` ADD CONSTRAINT `permits_traveler_id_fkey` FOREIGN KEY (`traveler_id`) REFERENCES `travelers`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trip_updates` ADD CONSTRAINT `trip_updates_trip_id_fkey` FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trip_updates` ADD CONSTRAINT `trip_updates_staff_assignment_id_fkey` FOREIGN KEY (`staff_assignment_id`) REFERENCES `staff_assignments`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trip_updates` ADD CONSTRAINT `trip_updates_corrects_update_id_fkey` FOREIGN KEY (`corrects_update_id`) REFERENCES `trip_updates`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trip_incidents` ADD CONSTRAINT `trip_incidents_trip_id_fkey` FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trip_incidents` ADD CONSTRAINT `trip_incidents_staff_assignment_id_fkey` FOREIGN KEY (`staff_assignment_id`) REFERENCES `staff_assignments`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trip_incidents` ADD CONSTRAINT `trip_incidents_reported_by_id_fkey` FOREIGN KEY (`reported_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trip_incidents` ADD CONSTRAINT `trip_incidents_resolved_by_id_fkey` FOREIGN KEY (`resolved_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;


-- Operational row invariants. Membership and lifecycle checks use trip locks.
ALTER TABLE `trip_tasks`
    ADD CONSTRAINT `trip_tasks_completion_check` CHECK (
        (`status` = 'COMPLETED') = (`completed_at` IS NOT NULL)
        AND (`completed_at` IS NULL) = (`completed_by_id` IS NULL)
    ),
    ADD CONSTRAINT `trip_tasks_not_applicable_check` CHECK (
        (`status` = 'NOT_APPLICABLE') = (`not_applicable_reason` IS NOT NULL)
        AND (`not_applicable_reason` IS NULL OR CHAR_LENGTH(TRIM(`not_applicable_reason`)) > 0)
    );

ALTER TABLE `permits`
    ADD CONSTRAINT `permits_date_range_check` CHECK (
        (`valid_from` IS NULL OR `valid_until` IS NULL OR `valid_from` <= `valid_until`)
        AND (`issued_at` IS NULL OR `valid_until` IS NULL OR `issued_at` <= `valid_until`)
    ),
    ADD CONSTRAINT `permits_issued_details_check` CHECK (
        `status` <> 'ISSUED' OR
        (`permit_number` IS NOT NULL AND CHAR_LENGTH(TRIM(`permit_number`)) > 0
         AND `issuing_authority` IS NOT NULL AND CHAR_LENGTH(TRIM(`issuing_authority`)) > 0
         AND `issued_at` IS NOT NULL AND `valid_from` IS NOT NULL AND `valid_until` IS NOT NULL)
    );

ALTER TABLE `trip_updates`
    ADD CONSTRAINT `trip_updates_day_number_check` CHECK (`day_number` IS NULL OR `day_number` > 0),
    ADD CONSTRAINT `trip_updates_correction_check` CHECK (
        `corrects_update_id` IS NULL OR `corrects_update_id` <> `id`
    );

ALTER TABLE `trip_incidents`
    ADD CONSTRAINT `trip_incidents_resolution_check` CHECK (
        (`status` = 'RESOLVED') = (`resolved_at` IS NOT NULL)
        AND (`resolved_at` IS NULL) = (`resolved_by_id` IS NULL)
        AND (`resolved_at` IS NULL) = (`resolution_notes` IS NULL)
        AND (`resolved_at` IS NULL OR `resolved_at` >= `occurred_at`)
    );
