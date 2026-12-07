// Money is stored as integer paise. `id` is chosen by the app, which makes a
// retried request harmless; it is unique per owner.
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

/** The member id of the account holder. Every group contains it. */
export const ME = 'you';

export const GROUP_ICONS = ['trip', 'home', 'food', 'other'] as const;
export const PAYMENT_METHODS = ['upi', 'cash', 'bank'] as const;

export type Member = { id: string; name: string };

@Schema({ versionKey: false })
export class Group {
  @Prop({ type: String, required: true })
  owner: string;

  @Prop({ type: String, required: true })
  id: string;

  @Prop({ type: String, required: true })
  name: string;

  @Prop({ type: String, required: true, enum: GROUP_ICONS })
  icon: (typeof GROUP_ICONS)[number];

  @Prop({ type: [{ _id: false, id: String, name: String }], required: true })
  members: Member[];

  @Prop({ type: Number, required: true })
  createdAt: number;
}

@Schema({ versionKey: false })
export class Expense {
  @Prop({ type: String, required: true })
  owner: string;

  @Prop({ type: String, required: true })
  id: string;

  @Prop({ type: String, required: true })
  groupId: string;

  @Prop({ type: String, required: true })
  description: string;

  @Prop({ type: Number, required: true })
  amountCents: number;

  @Prop({ type: String, required: true })
  paidBy: string;

  /** Member id to their part of the cost. Adds up to amountCents. */
  @Prop({ type: Object, required: true })
  shares: Record<string, number>;

  @Prop({ type: String, required: true })
  date: string;

  @Prop({ type: Number, required: true })
  createdAt: number;
}

@Schema({ versionKey: false })
export class Payment {
  @Prop({ type: String, required: true })
  owner: string;

  @Prop({ type: String, required: true })
  id: string;

  @Prop({ type: String, required: true })
  groupId: string;

  @Prop({ type: String, required: true })
  from: string;

  @Prop({ type: String, required: true })
  to: string;

  @Prop({ type: Number, required: true })
  amountCents: number;

  @Prop({ type: String, required: true, enum: PAYMENT_METHODS })
  method: (typeof PAYMENT_METHODS)[number];

  @Prop({ type: String, default: '' })
  note: string;

  @Prop({ type: Number, required: true })
  createdAt: number;
}

export const GroupSchema = SchemaFactory.createForClass(Group);
export const ExpenseSchema = SchemaFactory.createForClass(Expense);
export const PaymentSchema = SchemaFactory.createForClass(Payment);

for (const schema of [GroupSchema, ExpenseSchema, PaymentSchema]) {
  schema.index({ owner: 1, id: 1 }, { unique: true });
}
