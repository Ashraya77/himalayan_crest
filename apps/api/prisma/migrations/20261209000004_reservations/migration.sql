-- CreateTable
CREATE TABLE `customers` (
    `id` CHAR(36) NOT NULL,
    `full_name` VARCHAR(200) NOT NULL,
    `email` VARCHAR(254) NULL,
    `phone` VARCHAR(32) NULL,
    `nationality` CHAR(2) NULL,
    `preferred_language` VARCHAR(100) NULL,
    `notes` TEXT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    CONSTRAINT `customers_has_contact` CHECK (
        (`email` IS NOT NULL AND CHAR_LENGTH(TRIM(`email`)) > 0) OR
        (`phone` IS NOT NULL AND CHAR_LENGTH(TRIM(`phone`)) > 0)
    ),
    INDEX `customers_is_active_full_name_idx`(`is_active`, `full_name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inquiries` (
    `id` CHAR(36) NOT NULL,
    `customer_id` CHAR(36) NULL,
    `package_id` CHAR(36) NULL,
    `full_name` VARCHAR(200) NOT NULL,
    `email` VARCHAR(254) NULL,
    `phone` VARCHAR(32) NULL,
    `source` ENUM('WEBSITE', 'WHATSAPP', 'EMAIL', 'PHONE', 'TRIPADVISOR', 'SOCIAL_MEDIA', 'REFERRAL', 'WALK_IN', 'OTHER') NOT NULL,
    `status` ENUM('NEW', 'CONTACTED', 'NEGOTIATING', 'CONVERTED', 'CLOSED', 'LOST') NOT NULL DEFAULT 'NEW',
    `preferred_start_date` DATE NULL,
    `preferred_end_date` DATE NULL,
    `group_size` INTEGER NULL,
    `message` TEXT NULL,
    `quoted_amount` DECIMAL(14, 4) NULL,
    `quoted_currency` CHAR(3) NULL,
    `notes` TEXT NULL,
    `next_follow_up_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    CONSTRAINT `inquiries_has_contact` CHECK (
        (`email` IS NOT NULL AND CHAR_LENGTH(TRIM(`email`)) > 0) OR
        (`phone` IS NOT NULL AND CHAR_LENGTH(TRIM(`phone`)) > 0)
    ),
    CONSTRAINT `inquiries_valid_preferred_dates` CHECK (`preferred_end_date` >= `preferred_start_date`),
    CONSTRAINT `inquiries_positive_group_size` CHECK (`group_size` > 0),
    CONSTRAINT `inquiries_valid_quote` CHECK (
        (`quoted_amount` IS NULL AND `quoted_currency` IS NULL) OR
        (`quoted_amount` IS NOT NULL AND `quoted_amount` >= 0 AND `quoted_currency` IS NOT NULL)
    ),
    INDEX `inquiries_customer_id_created_at_idx`(`customer_id`, `created_at`),
    INDEX `inquiries_package_id_status_idx`(`package_id`, `status`),
    INDEX `inquiries_status_next_follow_up_at_idx`(`status`, `next_follow_up_at`),
    INDEX `inquiries_next_follow_up_at_idx`(`next_follow_up_at`),
    INDEX `inquiries_source_created_at_idx`(`source`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bookings` (
    `id` CHAR(36) NOT NULL,
    `booking_reference` VARCHAR(32) NOT NULL,
    `customer_id` CHAR(36) NOT NULL,
    `package_id` CHAR(36) NOT NULL,
    `inquiry_id` CHAR(36) NULL,
    `package_title_snapshot` VARCHAR(200) NOT NULL,
    `start_date` DATE NOT NULL,
    `end_date` DATE NOT NULL,
    `group_size` INTEGER NOT NULL,
    `total_amount` DECIMAL(14, 4) NOT NULL,
    `currency` CHAR(3) NOT NULL,
    `status` ENUM('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED') NOT NULL DEFAULT 'PENDING',
    `source` ENUM('WEBSITE', 'WHATSAPP', 'EMAIL', 'PHONE', 'TRIPADVISOR', 'SOCIAL_MEDIA', 'REFERRAL', 'WALK_IN', 'OTHER') NOT NULL,
    `special_requests` TEXT NULL,
    `notes` TEXT NULL,
    `confirmed_at` DATETIME(3) NULL,
    `cancelled_at` DATETIME(3) NULL,
    `cancellation_reason` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    CONSTRAINT `bookings_valid_dates` CHECK (`end_date` >= `start_date`),
    CONSTRAINT `bookings_positive_group_size` CHECK (`group_size` > 0),
    CONSTRAINT `bookings_nonnegative_total` CHECK (`total_amount` >= 0),
    CONSTRAINT `bookings_confirmation_date` CHECK (
        `status` NOT IN ('CONFIRMED', 'COMPLETED') OR `confirmed_at` IS NOT NULL
    ),
    CONSTRAINT `bookings_cancellation_details` CHECK (
        `status` <> 'CANCELLED' OR
        (`cancelled_at` IS NOT NULL AND `cancellation_reason` IS NOT NULL AND CHAR_LENGTH(TRIM(`cancellation_reason`)) > 0)
    ),
    UNIQUE INDEX `bookings_booking_reference_key`(`booking_reference`),
    UNIQUE INDEX `bookings_inquiry_id_key`(`inquiry_id`),
    INDEX `bookings_customer_id_created_at_idx`(`customer_id`, `created_at`),
    INDEX `bookings_package_id_start_date_idx`(`package_id`, `start_date`),
    INDEX `bookings_status_start_date_idx`(`status`, `start_date`),
    INDEX `bookings_source_created_at_idx`(`source`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `travelers` (
    `id` CHAR(36) NOT NULL,
    `booking_id` CHAR(36) NOT NULL,
    `full_name` VARCHAR(200) NOT NULL,
    `nationality` CHAR(2) NULL,
    `date_of_birth` DATE NULL,
    `email` VARCHAR(254) NULL,
    `phone` VARCHAR(32) NULL,
    `emergency_contact_name` VARCHAR(200) NULL,
    `emergency_contact_phone` VARCHAR(32) NULL,
    `dietary_requirements` VARCHAR(500) NULL,
    `special_requirements` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `travelers_booking_id_created_at_idx`(`booking_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `inquiries` ADD CONSTRAINT `inquiries_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `inquiries` ADD CONSTRAINT `inquiries_package_id_fkey` FOREIGN KEY (`package_id`) REFERENCES `trek_packages`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_package_id_fkey` FOREIGN KEY (`package_id`) REFERENCES `trek_packages`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_inquiry_id_fkey` FOREIGN KEY (`inquiry_id`) REFERENCES `inquiries`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `travelers` ADD CONSTRAINT `travelers_booking_id_fkey` FOREIGN KEY (`booking_id`) REFERENCES `bookings`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
