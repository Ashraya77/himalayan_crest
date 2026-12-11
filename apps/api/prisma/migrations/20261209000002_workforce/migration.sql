-- CreateTable
CREATE TABLE `staff_members` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NULL,
    `full_name` VARCHAR(200) NOT NULL,
    `phone` VARCHAR(32) NOT NULL,
    `email` VARCHAR(254) NULL,
    `photo_url` VARCHAR(2048) NULL,
    `type` ENUM('GUIDE', 'ASSISTANT_GUIDE', 'PORTER', 'OTHER') NOT NULL,
    `employment_type` ENUM('PERMANENT', 'FREELANCE', 'SEASONAL') NOT NULL,
    `license_number` VARCHAR(100) NULL,
    `license_expires_at` DATE NULL,
    `languages` JSON NOT NULL,
    `expertise` JSON NOT NULL,
    `years_of_experience` INTEGER NULL,
    `daily_rate` DECIMAL(12, 2) NULL,
    `emergency_contact_name` VARCHAR(200) NULL,
    `emergency_contact_phone` VARCHAR(32) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    CONSTRAINT `staff_members_daily_rate_nonnegative` CHECK (`daily_rate` >= 0),
    CONSTRAINT `staff_members_experience_nonnegative` CHECK (`years_of_experience` >= 0),
    CONSTRAINT `staff_members_login_guide_type` CHECK (`user_id` IS NULL OR `type` IN ('GUIDE', 'ASSISTANT_GUIDE')),
    UNIQUE INDEX `staff_members_user_id_key`(`user_id`),
    INDEX `staff_members_type_is_active_idx`(`type`, `is_active`),
    INDEX `staff_members_employment_type_is_active_idx`(`employment_type`, `is_active`),
    INDEX `staff_members_is_active_full_name_idx`(`is_active`, `full_name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `staff_availability` (
    `id` CHAR(36) NOT NULL,
    `staff_member_id` CHAR(36) NOT NULL,
    `start_date` DATE NOT NULL,
    `end_date` DATE NOT NULL,
    `reason` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    CONSTRAINT `staff_availability_date_range` CHECK (`end_date` >= `start_date`),
    INDEX `staff_availability_staff_member_id_start_date_end_date_idx`(`staff_member_id`, `start_date`, `end_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `staff_members` ADD CONSTRAINT `staff_members_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `staff_availability` ADD CONSTRAINT `staff_availability_staff_member_id_fkey` FOREIGN KEY (`staff_member_id`) REFERENCES `staff_members`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
