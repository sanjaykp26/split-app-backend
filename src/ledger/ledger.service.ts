import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  CreateExpenseDto,
  CreatePaymentDto,
  ID_PATTERN,
  SaveGroupDto,
} from './ledger.dto.js';
import { Expense, Group, ME, Payment } from './ledger.schemas.js';

/** Hides database fields from responses. */
const PUBLIC = { _id: 0, owner: 0 } as const;

// Every query filters by owner: that is what keeps accounts apart.
@Injectable()
export class LedgerService {
  constructor(
    @InjectModel(Group.name) private readonly groups: Model<Group>,
    @InjectModel(Expense.name) private readonly expenses: Model<Expense>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
  ) {}

  async everything(owner: string) {
    const [groups, expenses, payments] = await Promise.all([
      this.groups.find({ owner }, PUBLIC).sort({ createdAt: -1 }).lean(),
      this.expenses.find({ owner }, PUBLIC).sort({ createdAt: -1 }).lean(),
      this.payments.find({ owner }, PUBLIC).sort({ createdAt: -1 }).lean(),
    ]);
    return { groups, expenses, payments };
  }

  /** Creates the group, or replaces the one with this id. */
  async saveGroup(owner: string, id: string, dto: SaveGroupDto) {
    if (!ID_PATTERN.test(id)) throw new BadRequestException('Invalid group id');
    const ids = new Set(dto.members.map((m) => m.id));
    const names = new Set(dto.members.map((m) => m.name.toLowerCase()));
    if (ids.size !== dto.members.length || names.size !== dto.members.length) {
      throw new BadRequestException('Members must be different people');
    }
    if (!ids.has(ME)) throw new BadRequestException('The group must include you');

    const [expenses, payments] = await Promise.all([
      this.expenses.find({ owner, groupId: id }).lean(),
      this.payments.find({ owner, groupId: id }).lean(),
    ]);
    const used = [
      ...expenses.flatMap((e) => [e.paidBy, ...Object.keys(e.shares)]),
      ...payments.flatMap((p) => [p.from, p.to]),
    ];
    if (used.some((member) => !ids.has(member))) {
      throw new ConflictException('People with expenses or payments cannot be removed');
    }

    return this.groups
      .findOneAndUpdate(
        { owner, id },
        {
          $set: {
            name: dto.name,
            icon: dto.icon,
            members: dto.members.map(({ id, name }) => ({ id, name })),
          },
          $setOnInsert: { createdAt: Date.now() },
        },
        { upsert: true, returnDocument: 'after', projection: PUBLIC },
      )
      .lean();
  }

  async deleteGroup(owner: string, id: string) {
    await this.expenses.deleteMany({ owner, groupId: id });
    await this.payments.deleteMany({ owner, groupId: id });
    const { deletedCount } = await this.groups.deleteOne({ owner, id });
    if (!deletedCount) throw new NotFoundException('Group not found');
  }

  async addExpense(owner: string, dto: CreateExpenseDto) {
    await this.checkExpense(owner, dto);
    return this.insertOnce(this.expenses, owner, dto);
  }

  /** Replaces an expense. It stays in its group and keeps its creation time. */
  async updateExpense(owner: string, id: string, dto: CreateExpenseDto) {
    if (dto.id !== id) throw new BadRequestException('Expense id does not match');
    await this.checkExpense(owner, dto);

    const { description, amountCents, paidBy, shares, date } = dto;
    const updated = await this.expenses
      .findOneAndUpdate(
        { owner, id, groupId: dto.groupId },
        { $set: { description, amountCents, paidBy, shares, date } },
        { returnDocument: 'after', projection: PUBLIC },
      )
      .lean();
    if (!updated) throw new NotFoundException('Expense not found');
    return updated;
  }

  private async checkExpense(owner: string, dto: CreateExpenseDto) {
    const members = await this.memberIds(owner, dto.groupId);
    if (!members.has(dto.paidBy)) throw new BadRequestException('Unknown payer');

    const shares = Object.entries(dto.shares);
    if (
      shares.some(
        ([member, cents]) => !members.has(member) || !Number.isInteger(cents) || cents < 1,
      )
    ) {
      throw new BadRequestException('Shares must be positive amounts for group members');
    }
    if (shares.reduce((sum, [, cents]) => sum + cents, 0) !== dto.amountCents) {
      throw new BadRequestException('Shares must add up to the amount');
    }
  }

  async addPayment(owner: string, dto: CreatePaymentDto) {
    const members = await this.memberIds(owner, dto.groupId);
    if (!members.has(dto.from) || !members.has(dto.to) || dto.from === dto.to) {
      throw new BadRequestException('A payment needs two different group members');
    }
    return this.insertOnce(this.payments, owner, dto);
  }

  async deleteExpense(owner: string, id: string) {
    const { deletedCount } = await this.expenses.deleteOne({ owner, id });
    if (!deletedCount) throw new NotFoundException('Expense not found');
  }

  async deletePayment(owner: string, id: string) {
    const { deletedCount } = await this.payments.deleteOne({ owner, id });
    if (!deletedCount) throw new NotFoundException('Payment not found');
  }

  async clear(owner: string) {
    await this.expenses.deleteMany({ owner });
    await this.payments.deleteMany({ owner });
    await this.groups.deleteMany({ owner });
  }

  private async memberIds(owner: string, groupId: string) {
    const group = await this.groups.findOne({ owner, id: groupId }).lean();
    if (!group) throw new NotFoundException('Group not found');
    return new Set(group.members.map((m) => m.id));
  }

  /** Inserts the record. Sending the same id again returns what is already stored. */
  private async insertOnce<T>(model: Model<T>, owner: string, data: { id: string }) {
    const filter = { owner, id: data.id } as Record<string, string>;
    await model.updateOne(
      filter,
      { $setOnInsert: { ...data, owner, createdAt: Date.now() } as never },
      { upsert: true },
    );
    return model.findOne(filter, PUBLIC).lean();
  }
}
