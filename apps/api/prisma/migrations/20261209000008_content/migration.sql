-- AlterTable
ALTER TABLE `destinations` ADD COLUMN `cover_media_id` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `package_images` ADD COLUMN `media_id` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `trek_packages` ADD COLUMN `cover_media_id` CHAR(36) NULL;

-- CreateTable
CREATE TABLE `media` (
    `id` CHAR(36) NOT NULL,
    `original_filename` VARCHAR(255) NOT NULL,
    `storage_key` VARCHAR(50) NOT NULL,
    `mime_type` VARCHAR(40) NOT NULL,
    `size_bytes` INTEGER NOT NULL,
    `width` INTEGER NULL,
    `height` INTEGER NULL,
    `alt_text` VARCHAR(250) NULL,
    `caption` VARCHAR(500) NULL,
    `uploaded_by_id` CHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `media_storage_key_key`(`storage_key`),
    INDEX `media_created_at_id_idx`(`created_at`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blog_posts` (
    `id` CHAR(36) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `slug` VARCHAR(180) NOT NULL,
    `excerpt` VARCHAR(500) NOT NULL,
    `content` LONGTEXT NOT NULL,
    `cover_media_id` CHAR(36) NULL,
    `author_name` VARCHAR(200) NULL,
    `tags` JSON NOT NULL,
    `status` ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `is_featured` BOOLEAN NOT NULL DEFAULT false,
    `meta_title` VARCHAR(200) NULL,
    `meta_description` VARCHAR(500) NULL,
    `published_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `blog_posts_slug_key`(`slug`),
    INDEX `blog_posts_status_published_at_idx`(`status`, `published_at`),
    INDEX `blog_posts_status_is_featured_published_at_idx`(`status`, `is_featured`, `published_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `testimonials` (
    `id` CHAR(36) NOT NULL,
    `customer_name` VARCHAR(200) NOT NULL,
    `country` CHAR(2) NULL,
    `package_id` CHAR(36) NULL,
    `media_id` CHAR(36) NULL,
    `rating` INTEGER NOT NULL,
    `review` TEXT NOT NULL,
    `source` VARCHAR(200) NULL,
    `source_url` VARCHAR(2048) NULL,
    `is_published` BOOLEAN NOT NULL DEFAULT false,
    `is_featured` BOOLEAN NOT NULL DEFAULT false,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `testimonials_is_published_sort_order_idx`(`is_published`, `sort_order`),
    INDEX `testimonials_package_id_is_published_sort_order_idx`(`package_id`, `is_published`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `faqs` (
    `id` CHAR(36) NOT NULL,
    `package_id` CHAR(36) NULL,
    `question` VARCHAR(300) NOT NULL,
    `answer` TEXT NOT NULL,
    `category` VARCHAR(100) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `faqs_package_id_is_active_sort_order_idx`(`package_id`, `is_active`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `business_profile` (
    `id` INTEGER NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `description` VARCHAR(500) NULL,
    `email` VARCHAR(254) NULL,
    `phones` JSON NOT NULL,
    `whatsapp` VARCHAR(32) NULL,
    `address` VARCHAR(500) NULL,
    `social_links` JSON NOT NULL,
    `latitude` DECIMAL(9, 6) NULL,
    `longitude` DECIMAL(9, 6) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `destinations` ADD CONSTRAINT `destinations_cover_media_id_fkey` FOREIGN KEY (`cover_media_id`) REFERENCES `media`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `trek_packages` ADD CONSTRAINT `trek_packages_cover_media_id_fkey` FOREIGN KEY (`cover_media_id`) REFERENCES `media`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `package_images` ADD CONSTRAINT `package_images_media_id_fkey` FOREIGN KEY (`media_id`) REFERENCES `media`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `media` ADD CONSTRAINT `media_uploaded_by_id_fkey` FOREIGN KEY (`uploaded_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `blog_posts` ADD CONSTRAINT `blog_posts_cover_media_id_fkey` FOREIGN KEY (`cover_media_id`) REFERENCES `media`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `testimonials` ADD CONSTRAINT `testimonials_package_id_fkey` FOREIGN KEY (`package_id`) REFERENCES `trek_packages`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `testimonials` ADD CONSTRAINT `testimonials_media_id_fkey` FOREIGN KEY (`media_id`) REFERENCES `media`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `faqs` ADD CONSTRAINT `faqs_package_id_fkey` FOREIGN KEY (`package_id`) REFERENCES `trek_packages`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE `media`
    ADD CONSTRAINT `media_size_check` CHECK (`size_bytes` > 0),
    ADD CONSTRAINT `media_dimensions_check` CHECK ((`width` IS NULL AND `height` IS NULL) OR (`width` IS NOT NULL AND `height` IS NOT NULL AND `width` > 0 AND `height` > 0)),
    ADD CONSTRAINT `media_mime_check` CHECK (`mime_type` IN ('image/jpeg', 'image/png', 'image/webp'));
ALTER TABLE `blog_posts`
    ADD CONSTRAINT `blog_posts_publication_check` CHECK ((`status` = 'PUBLISHED') = (`published_at` IS NOT NULL));
ALTER TABLE `testimonials`
    ADD CONSTRAINT `testimonials_rating_check` CHECK (`rating` BETWEEN 1 AND 5),
    ADD CONSTRAINT `testimonials_order_check` CHECK (`sort_order` >= 0);
ALTER TABLE `faqs`
    ADD CONSTRAINT `faqs_order_check` CHECK (`sort_order` >= 0);
ALTER TABLE `business_profile`
    ADD CONSTRAINT `business_profile_singleton_check` CHECK (`id` = 1),
    ADD CONSTRAINT `business_profile_coordinates_check` CHECK ((`latitude` IS NULL AND `longitude` IS NULL)
        OR (`latitude` IS NOT NULL AND `longitude` IS NOT NULL AND `latitude` BETWEEN -90 AND 90 AND `longitude` BETWEEN -180 AND 180));
