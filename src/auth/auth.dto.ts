import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsString, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { AVATARS } from '../users/user.schema.js';

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const email = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class LoginDto {
  @Transform(email)
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  password: string;
}

export class RegisterDto {
  @Transform(email)
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8, { message: 'password must be at least 8 characters' })
  @MaxLength(200)
  password: string;

  @Transform(trimmed)
  @IsString()
  @MaxLength(30)
  name: string;
}

export class UpdateMeDto {
  // Either field may be left out, but not set to null.
  @ValidateIf((_, value) => value !== undefined)
  @Transform(trimmed)
  @IsString()
  @MaxLength(30)
  name?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['', ...AVATARS])
  avatar?: string;
}
