-- AlterTable
ALTER TABLE `account_audit` ADD COLUMN `previous_role` ENUM('super_admin', 'admin', 'guide') NULL,
    MODIFY `action` ENUM('SUPER_ADMIN_BOOTSTRAPPED', 'ACCOUNT_CREATED', 'ACCOUNT_UPDATED', 'PASSWORD_RESET', 'ACCOUNT_DEACTIVATED', 'SESSIONS_REVOKED', 'PASSWORD_CHANGED', 'TWO_FACTOR_ENROLLED', 'BACKUP_CODES_REGENERATED', 'SUPER_ADMIN_RECOVERED', 'ROLE_CHANGED') NOT NULL;

-- Use the existing authentication cutoff to invalidate sessions and pending
-- challenges whose authentication began under the previous role.
CREATE TRIGGER `users_cut_off_sessions_on_role_change`
BEFORE UPDATE ON `users`
FOR EACH ROW
SET NEW.`sessions_valid_after` = CASE
    WHEN OLD.`role` <> NEW.`role` THEN
        GREATEST(NEW.`sessions_valid_after`, DATE_ADD(CURRENT_TIMESTAMP(3), INTERVAL 1000 MICROSECOND))
    ELSE NEW.`sessions_valid_after`
END;

-- SQL maintenance runs outside the application; there is no application actor.
CREATE TRIGGER `users_audit_role_change`
AFTER UPDATE ON `users`
FOR EACH ROW
INSERT INTO `account_audit` (`id`, `target_id`, `action`, `role`, `previous_role`)
SELECT UUID(), NEW.`id`, 'ROLE_CHANGED', NEW.`role`, OLD.`role`
WHERE OLD.`role` <> NEW.`role`;
