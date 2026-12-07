import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class User {
  @Prop({ type: String, required: true, unique: true })
  email: string;

  /** Left out of queries unless asked for, so it can't slip into a response. */
  @Prop({ type: String, required: true, select: false })
  passwordHash: string;

  @Prop({ type: String, default: '' })
  name: string;
}

export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);

/** The user as the rest of the app and the API see it. */
export type PublicUser = { id: string; email: string; name: string };

export const toPublicUser = (user: {
  _id: unknown;
  email: string;
  name?: string;
}): PublicUser => ({ id: String(user._id), email: user.email, name: user.name ?? '' });
