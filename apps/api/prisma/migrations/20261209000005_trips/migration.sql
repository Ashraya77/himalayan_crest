-- AlterTable
ALTER TABLE `bookings` ADD COLUMN `trip_id` CHAR(36) NULL;

-- CreateTable
CREATE TABLE `trips` (
    `id` CHAR(36) NOT NULL,
    `reference` VARCHAR(32) NOT NULL,
    `package_id` CHAR(36) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `type` ENUM('PRIVATE', 'GROUP') NOT NULL,
    `start_date` DATE NOT NULL,
    `end_date` DATE NOT NULL,
    `capacity` INTEGER NOT NULL,
    `status` ENUM('PLANNED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'PLANNED',
    `itinerary_snapshot` JSON NOT NULL,
    `notes` TEXT NULL,
    `started_at` DATETIME(3) NULL,
    `completed_at` DATETIME(3) NULL,
    `cancelled_at` DATETIME(3) NULL,
    `cancellation_reason` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `trips_reference_key`(`reference`),
    INDEX `trips_package_id_start_date_idx`(`package_id`, `start_date`),
    INDEX `trips_status_start_date_idx`(`status`, `start_date`),
    INDEX `trips_type_start_date_idx`(`type`, `start_date`),
    INDEX `trips_start_date_end_date_idx`(`start_date`, `end_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `staff_assignments` (
    `id` CHAR(36) NOT NULL,
    `trip_id` CHAR(36) NOT NULL,
    `staff_member_id` CHAR(36) NOT NULL,
    `role` ENUM('LEAD_GUIDE', 'ASSISTANT_GUIDE', 'PORTER', 'OTHER') NOT NULL,
    `start_date` DATE NOT NULL,
    `end_date` DATE NOT NULL,
    `daily_rate` DECIMAL(12, 2) NOT NULL,
    `payable_days` INTEGER NOT NULL,
    `allowance` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `status` ENUM('ASSIGNED', 'ACCEPTED', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'ASSIGNED',
    `notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `staff_assignments_trip_id_status_role_idx`(`trip_id`, `status`, `role`),
    INDEX `staff_assignments_staff_member_id_status_start_date_end_date_idx`(`staff_member_id`, `status`, `start_date`, `end_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `bookings_trip_id_status_idx` ON `bookings`(`trip_id`, `status`);

-- AddForeignKey
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_trip_id_fkey` FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trips` ADD CONSTRAINT `trips_package_id_fkey` FOREIGN KEY (`package_id`) REFERENCES `trek_packages`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `staff_assignments` ADD CONSTRAINT `staff_assignments_trip_id_fkey` FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `staff_assignments` ADD CONSTRAINT `staff_assignments_staff_member_id_fkey` FOREIGN KEY (`staff_member_id`) REFERENCES `staff_members`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Operational invariants supported by MariaDB 10.11
ALTER TABLE `trips`
    ADD CONSTRAINT `trips_date_range_check` CHECK (`start_date` <= `end_date`),
    ADD CONSTRAINT `trips_capacity_check` CHECK (`capacity` > 0),
    ADD CONSTRAINT `trips_itinerary_duration_check` CHECK (
        JSON_TYPE(`itinerary_snapshot`) = 'ARRAY'
        AND JSON_LENGTH(`itinerary_snapshot`) = DATEDIFF(`end_date`, `start_date`) + 1
    );

ALTER TABLE `staff_assignments`
    ADD CONSTRAINT `staff_assignments_date_range_check` CHECK (`start_date` <= `end_date`),
    ADD CONSTRAINT `staff_assignments_compensation_check` CHECK (
        `daily_rate` >= 0 AND `allowance` >= 0 AND `payable_days` > 0
    );
