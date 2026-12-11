UPDATE `users`
SET `must_change_password` = false
WHERE `role` = 'guide';
