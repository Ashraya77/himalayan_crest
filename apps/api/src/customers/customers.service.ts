import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AUTH_DATABASE } from '../auth/providers/auth-database.provider.js';
import { requireContact } from '../common/validation/reservation.dto.js';
import { Prisma, PrismaClient } from '../generated/prisma/client.js';
import type {
  CreateCustomerInput,
  CustomerListInput,
  UpdateCustomerInput,
} from './dto/customer.dto.js';

@Injectable()
export class CustomersService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  async create(data: CreateCustomerInput) {
    return { customer: await this.db.customer.create({ data }) };
  }

  async list({ offset, limit, search, isActive }: CustomerListInput) {
    const where: Prisma.CustomerWhereInput = { isActive };
    if (search) {
      where.OR = [
        { fullName: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } },
      ];
    }
    const [customers, total] = await this.db.$transaction(
      [
        this.db.customer.findMany({
          where,
          orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
          skip: offset,
          take: limit,
        }),
        this.db.customer.count({ where }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return { customers, total, offset, limit };
  }

  async get(id: string) {
    const customer = await this.db.customer.findUnique({ where: { id } });
    if (!customer) throw new NotFoundException('Customer not found.');
    return { customer };
  }

  async update(id: string, data: UpdateCustomerInput | { isActive: boolean }) {
    return this.db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM customers WHERE id = ${id} FOR UPDATE`;
        const current = await tx.customer.findUnique({ where: { id } });
        if (!current) throw new NotFoundException('Customer not found.');
        requireContact({ ...current, ...data });
        return { customer: await tx.customer.update({ where: { id }, data }) };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }
}
