ALTER TABLE `users`
    DROP CONSTRAINT `users_super_admin_requires_two_factor`;

DELETE FROM `two_factor`
WHERE `user_id` IN (
    SELECT `id` FROM `users` WHERE `role` = 'super_admin'
);

UPDATE `users`
SET `two_factor_enabled` = false
WHERE `role` = 'super_admin';
