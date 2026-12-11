DELETE FROM `two_factor`
WHERE `user_id` IN (
    SELECT `id` FROM `users` WHERE `role` = 'admin'
);

UPDATE `users`
SET `two_factor_enabled` = false
WHERE `role` = 'admin';
