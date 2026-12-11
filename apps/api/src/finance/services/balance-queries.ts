import { Prisma } from '../../generated/prisma/client.js';

// Keep aggregate reports and detail lists on the same balance predicates.
export const bookingNet = Prisma.sql`COALESCE((
  SELECT SUM(IF(p.type = 'RECEIPT', p.amount, -p.amount))
  FROM payments p WHERE p.booking_id = b.id AND p.status = 'RECORDED'
), 0)`;
export const assignmentWagesPaid = Prisma.sql`COALESCE((
  SELECT SUM(p.amount) FROM staff_payments p
  WHERE p.staff_assignment_id = a.id AND p.status = 'RECORDED' AND p.type <> 'REIMBURSEMENT'
), 0)`;
export const assignmentAgreed = Prisma.sql`(a.daily_rate * a.payable_days + a.allowance)`;
