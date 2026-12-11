-- CreateTable
CREATE TABLE `destinations` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `slug` VARCHAR(180) NOT NULL,
    `description` TEXT NULL,
    `cover_image_url` VARCHAR(2048) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `destinations_slug_key`(`slug`),
    INDEX `destinations_is_active_name_idx`(`is_active`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `trek_packages` (
    `id` CHAR(36) NOT NULL,
    `destination_id` CHAR(36) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `slug` VARCHAR(180) NOT NULL,
    `summary` VARCHAR(500) NOT NULL,
    `description` LONGTEXT NOT NULL,
    `type` ENUM('TREKKING', 'TOUR', 'EXPEDITION', 'DAY_HIKE', 'OTHER') NOT NULL,
    `difficulty` ENUM('EASY', 'MODERATE', 'CHALLENGING', 'DIFFICULT') NOT NULL,
    `duration_days` INTEGER NOT NULL,
    `max_altitude_meters` INTEGER NULL,
    `starting_price` DECIMAL(14, 4) NOT NULL,
    `currency` CHAR(3) NOT NULL,
    `min_group_size` INTEGER NULL,
    `max_group_size` INTEGER NULL,
    `starting_location` VARCHAR(200) NULL,
    `ending_location` VARCHAR(200) NULL,
    `accommodation` TEXT NULL,
    `meals` TEXT NULL,
    `transportation` TEXT NULL,
    `best_months` JSON NOT NULL,
    `highlights` JSON NOT NULL,
    `inclusions` JSON NOT NULL,
    `exclusions` JSON NOT NULL,
    `cover_image_url` VARCHAR(2048) NULL,
    `meta_title` VARCHAR(200) NULL,
    `meta_description` VARCHAR(500) NULL,
    `status` ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `is_featured` BOOLEAN NOT NULL DEFAULT false,
    `published_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    CONSTRAINT `trek_packages_positive_duration` CHECK (`duration_days` > 0),
    CONSTRAINT `trek_packages_nonnegative_price` CHECK (`starting_price` >= 0),
    CONSTRAINT `trek_packages_nonnegative_altitude` CHECK (`max_altitude_meters` >= 0),
    CONSTRAINT `trek_packages_valid_group_sizes` CHECK (
        (`min_group_size` IS NULL OR `min_group_size` > 0) AND
        (`max_group_size` IS NULL OR `max_group_size` > 0) AND
        (`min_group_size` IS NULL OR `max_group_size` IS NULL OR `min_group_size` <= `max_group_size`)
    ),
    CONSTRAINT `trek_packages_publication_timestamp` CHECK (`status` <> 'PUBLISHED' OR `published_at` IS NOT NULL),
    UNIQUE INDEX `trek_packages_slug_key`(`slug`),
    INDEX `trek_packages_destination_id_status_idx`(`destination_id`, `status`),
    INDEX `trek_packages_status_published_at_idx`(`status`, `published_at`),
    INDEX `trek_packages_status_is_featured_published_at_idx`(`status`, `is_featured`, `published_at`),
    INDEX `trek_packages_status_type_difficulty_duration_days_idx`(`status`, `type`, `difficulty`, `duration_days`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `itinerary_days` (
    `id` CHAR(36) NOT NULL,
    `package_id` CHAR(36) NOT NULL,
    `day_number` INTEGER NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NOT NULL,
    `starting_location` VARCHAR(200) NULL,
    `ending_location` VARCHAR(200) NULL,
    `altitude_meters` INTEGER NULL,
    `walking_duration_minutes` INTEGER NULL,
    `distance_km` DECIMAL(10, 3) NULL,
    `accommodation` VARCHAR(500) NULL,
    `meals` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    CONSTRAINT `itinerary_days_nonnegative_details` CHECK (
        (`altitude_meters` IS NULL OR `altitude_meters` >= 0) AND
        (`walking_duration_minutes` IS NULL OR `walking_duration_minutes` >= 0) AND
        (`distance_km` IS NULL OR `distance_km` >= 0)
    ),
    UNIQUE INDEX `itinerary_days_package_id_day_number_key`(`package_id`, `day_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `package_images` (
    `id` CHAR(36) NOT NULL,
    `package_id` CHAR(36) NOT NULL,
    `image_url` VARCHAR(2048) NOT NULL,
    `alt_text` VARCHAR(250) NULL,
    `caption` VARCHAR(500) NULL,
    `sort_order` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    CONSTRAINT `package_images_positive_sort_order` CHECK (`sort_order` > 0),
    INDEX `package_images_package_id_sort_order_idx`(`package_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `trek_packages` ADD CONSTRAINT `trek_packages_destination_id_fkey` FOREIGN KEY (`destination_id`) REFERENCES `destinations`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `itinerary_days` ADD CONSTRAINT `itinerary_days_package_id_fkey` FOREIGN KEY (`package_id`) REFERENCES `trek_packages`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `package_images` ADD CONSTRAINT `package_images_package_id_fkey` FOREIGN KEY (`package_id`) REFERENCES `trek_packages`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
