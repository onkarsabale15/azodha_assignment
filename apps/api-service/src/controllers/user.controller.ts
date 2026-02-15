import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '@packages/database';
import { AuthRequest } from '../middleware/auth.middleware';
import {
    SignupRequestSchema,
    SigninRequestSchema,
    SignupResponse,
    SigninResponse,
    MeResponse,
} from '@packages/common';
import { ConflictError, InvalidCredentialsError, NotFoundError, ValidationError } from '../errors/app-error';
import { setSuccessMessage } from '../middleware/response.middleware';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

export class UserController {

    signup = async (req: Request, res: Response, next: NextFunction) => {
        try {
            // Validate request body
            const validatedData = SignupRequestSchema.parse(req.body);
            const { email, password, name } = validatedData;

            // Check if user exists
            const existingUser = await prisma.user.findUnique({
                where: { email }
            });

            if (existingUser) {
                throw new ConflictError('User already exists');
            }

            // Hash password
            const hashedPassword = await bcrypt.hash(password, 10);

            // Create user
            const user = await prisma.user.create({
                data: {
                    email,
                    password: hashedPassword,
                    name: name || null
                }
            });

            // Generate JWT token (7 days = 604800 seconds)
            const token = jwt.sign(
                { id: user.id, email: user.email },
                JWT_SECRET,
                { expiresIn: 60 * 60 * 24 * 7 }
            );

            const response: SignupResponse = {
                token,
                user: {
                    id: user.id,
                    email: user.email,
                    name: user.name
                }
            };

            setSuccessMessage(res, 'User created successfully');
            res.status(201).json(response);
        } catch (error) {
            next(error);
        }
    }

    signin = async (req: Request, res: Response, next: NextFunction) => {
        try {
            // Validate request body
            const validatedData = SigninRequestSchema.parse(req.body);
            const { email, password } = validatedData;

            // Find user
            const user = await prisma.user.findUnique({
                where: { email }
            });

            if (!user) {
                throw new InvalidCredentialsError();
            }

            // Verify password
            const isValidPassword = await bcrypt.compare(password, user.password);

            if (!isValidPassword) {
                throw new InvalidCredentialsError();
            }

            // Generate JWT token (7 days = 604800 seconds)
            const token = jwt.sign(
                { id: user.id, email: user.email },
                JWT_SECRET,
                { expiresIn: 60 * 60 * 24 * 7 }
            );

            const response: SigninResponse = {
                token,
                user: {
                    id: user.id,
                    email: user.email,
                    name: user.name
                }
            };

            setSuccessMessage(res, 'Login successful');
            res.json(response);
        } catch (error) {
            next(error);
        }
    }

    me = async (req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new InvalidCredentialsError('Not authenticated');
            }

            const user = await prisma.user.findUnique({
                where: { id: req.user.id },
                select: {
                    id: true,
                    email: true,
                    name: true,
                    createdAt: true
                }
            });

            if (!user) {
                throw new NotFoundError('User not found');
            }

            const response: MeResponse = {
                user: {
                    ...user,
                    createdAt: user.createdAt.toISOString()
                }
            };

            setSuccessMessage(res, 'User retrieved successfully');
            res.json(response);
        } catch (error) {
            next(error);
        }
    }
}
