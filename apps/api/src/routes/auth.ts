import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { db } from '@engine/database';
import { ok, fail } from '../types/api';

const router = Router();

// JWT_SECRET existence is guaranteed by the startup guard in server.ts
const JWT_SECRET = process.env.JWT_SECRET as string;

// ---------------------------------------------------------------------------
// Validation Schemas
// ---------------------------------------------------------------------------
const RegisterSchema = z.object({
  email: z.string().email({ message: 'A valid email address is required.' }),
  password: z.string().min(8, { message: 'Password must be at least 8 characters.' }),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
});

const LoginSchema = z.object({
  email: z.string().email({ message: 'A valid email address is required.' }),
  password: z.string().min(1, { message: 'Password is required.' }),
});

// ---------------------------------------------------------------------------
// POST /api/auth/register
// ---------------------------------------------------------------------------
router.post('/register', async (req, res) => {
  // 1. Validate input — return 422 Unprocessable Entity on schema violations
  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(422).json(
      fail('VALIDATION_ERROR', parsed.error.issues[0].message)
    );
  }

  const { email, password, firstName, lastName } = parsed.data;

  try {
    // 2. Check for duplicate email — 409 Conflict (not 400 Bad Request)
    const existingUser = await db.user.findUnique({ where: { email } });
    if (existingUser) {
      return res.status(409).json(
        fail('USER_ALREADY_EXISTS', 'A user with this email already exists.')
      );
    }

    // 3. Hash password and create user
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await db.user.create({
      data: { email, password: hashedPassword, firstName, lastName },
    });

    return res.status(201).json(ok({ userId: user.id }));
  } catch (error) {
    return res.status(500).json(fail('INTERNAL_SERVER_ERROR', 'An error occurred during registration.'));
  }
});

// ---------------------------------------------------------------------------
// POST /api/auth/login
// ---------------------------------------------------------------------------
router.post('/login', async (req, res) => {
  // 1. Validate input
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(422).json(
      fail('VALIDATION_ERROR', parsed.error.issues[0].message)
    );
  }

  const { email, password } = parsed.data;

  try {
    // 2. Lookup user — deliberately vague error to prevent user enumeration
    const user = await db.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json(
        fail('INVALID_CREDENTIALS', 'Email or password is incorrect.')
      );
    }

    // 3. Verify password
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json(
        fail('INVALID_CREDENTIALS', 'Email or password is incorrect.')
      );
    }

    // 4. Issue JWT
    const token = jwt.sign(
      { userId: user.id, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    return res.status(200).json(ok({ token, role: user.role }));
  } catch (error) {
    return res.status(500).json(fail('INTERNAL_SERVER_ERROR', 'An error occurred during login.'));
  }
});

export default router;