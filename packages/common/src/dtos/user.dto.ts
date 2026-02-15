/**
 * User DTOs
 */

/**
 * User response (without sensitive data)
 */
export interface UserResponse {
    id: string;
    email: string;
    name: string | null;
    createdAt: string;
}

/**
 * Current user response
 */
export interface MeResponse {
    user: UserResponse;
}
