import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { LedgerController } from './ledger.controller.js';
import {
  Expense,
  ExpenseSchema,
  Group,
  GroupSchema,
  Payment,
  PaymentSchema,
} from './ledger.schemas.js';
import { LedgerService } from './ledger.service.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Group.name, schema: GroupSchema },
      { name: Expense.name, schema: ExpenseSchema },
      { name: Payment.name, schema: PaymentSchema },
    ]),
  ],
  controllers: [LedgerController],
  providers: [LedgerService],
})
export class LedgerModule {}
