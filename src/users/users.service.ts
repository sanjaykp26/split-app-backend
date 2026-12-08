import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import { PublicUser, toPublicUser, User } from './user.schema.js';

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private readonly users: Model<User>) {}

  async create(email: string, passwordHash: string, name: string): Promise<PublicUser> {
    try {
      return toPublicUser(await this.users.create({ email, passwordHash, name }));
    } catch (error) {
      // The unique index decides, so two sign-ups at once can't both succeed.
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }
  }

  async findCredentials(email: string) {
    const found = await this.users.findOne({ email }).select('+passwordHash').lean();
    return found ? { user: toPublicUser(found), passwordHash: found.passwordHash } : null;
  }

  async findById(id: string): Promise<PublicUser | null> {
    if (!isValidObjectId(id)) return null;
    const found = await this.users.findById(id).lean();
    return found ? toPublicUser(found) : null;
  }

  /** Changes only the fields that are given. */
  async update(
    id: string,
    { name, avatar }: { name?: string; avatar?: string },
  ): Promise<PublicUser | null> {
    const changes = {
      ...(name !== undefined && { name }),
      ...(avatar !== undefined && { avatar }),
    };
    const found = await this.users
      .findByIdAndUpdate(id, changes, { returnDocument: 'after' })
      .lean();
    return found ? toPublicUser(found) : null;
  }
}
