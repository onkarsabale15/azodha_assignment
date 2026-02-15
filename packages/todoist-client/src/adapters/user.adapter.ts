import { IUser } from '@packages/integration-types';
import { TodoistUser } from '../client';

export class UserAdapter {
    static toCommon(user: TodoistUser): IUser {
        return {
            id: user.id,
            email: user.email,
            fullName: user.full_name,
            timezone: user.timezone,
            isPremium: user.is_premium
        };
    }
}
