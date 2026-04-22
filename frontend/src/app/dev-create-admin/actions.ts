'use server';

import { auth } from '@/lib/auth';
import { APIError } from 'better-auth/api';
import pool from '@/lib/db';

export async function createAdminUser(data: {
  name: string;
  email: string;
  password: string;
}): Promise<{ success: true } | { success: false; error: string }> {
  if (process.env.NODE_ENV !== 'development') {
    return { success: false, error: 'Only available in development.' };
  }

  try {
    await auth.api.signUpEmail({
      body: {
        email: data.email,
        password: data.password,
        name: data.name,
      },
    });

    await pool.query('UPDATE "user" SET role = $1 WHERE email = $2', [
      'admin',
      data.email.toLowerCase().trim(),
    ]);

    return { success: true };
  } catch (err) {
    if (err instanceof APIError) {
      if (err.body?.code === 'USER_ALREADY_EXISTS') {
        return { success: false, error: 'Email already registered.' };
      }
      return { success: false, error: err.body?.message ?? 'Sign-up failed.' };
    }
    return { success: false, error: 'Something went wrong.' };
  }
}
