import { z } from 'zod';

// ============================================================================
// Auth DTOs
// ============================================================================

/**
 * Signup request
 */
export const SignupRequestSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    name: z.string().optional(),
});

export type SignupRequest = z.infer<typeof SignupRequestSchema>;

/**
 * Signup response
 */
export interface SignupResponse {
    token: string;
    user: {
        id: string;
        email: string;
        name: string | null;
    };
}

/**
 * Signin request
 */
export const SigninRequestSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(1, 'Password is required'),
});

export type SigninRequest = z.infer<typeof SigninRequestSchema>;

/**
 * Signin response
 */
export interface SigninResponse {
    token: string;
    user: {
        id: string;
        email: string;
        name: string | null;
    };
}

/**
 * OAuth authorize response
 */
export interface AuthorizeResponse {
    url: string;
}
