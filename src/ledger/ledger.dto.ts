import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsObject,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { GROUP_ICONS, PAYMENT_METHODS } from './ledger.schemas.js';

// Letters, digits and dashes only: ids become object keys in `shares`.
export const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{0,39}$/;
const MAX_CENTS = 1_000_000_000_000;

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class MemberDto {
  @Matches(ID_PATTERN)
  id: string;

  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  name: string;
}

export class SaveGroupDto {
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  name: string;

  @IsIn(GROUP_ICONS)
  icon: (typeof GROUP_ICONS)[number];

  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => MemberDto)
  members: MemberDto[];
}

export class CreateExpenseDto {
  @Matches(ID_PATTERN)
  id: string;

  @Matches(ID_PATTERN)
  groupId: string;

  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  description: string;

  @IsInt()
  @Min(1)
  @Max(MAX_CENTS)
  amountCents: number;

  @Matches(ID_PATTERN)
  paidBy: string;

  @IsObject()
  shares: Record<string, number>;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  date: string;
}

export class CreatePaymentDto {
  @Matches(ID_PATTERN)
  id: string;

  @Matches(ID_PATTERN)
  groupId: string;

  @Matches(ID_PATTERN)
  from: string;

  @Matches(ID_PATTERN)
  to: string;

  @IsInt()
  @Min(1)
  @Max(MAX_CENTS)
  amountCents: number;

  @IsIn(PAYMENT_METHODS)
  method: (typeof PAYMENT_METHODS)[number];

  @Transform(trimmed)
  @IsString()
  @MaxLength(80)
  note: string;
}
