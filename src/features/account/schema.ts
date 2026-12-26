import { z } from 'zod';
import { localYear } from '@/lib/time';

/** Messages are error codes from src/locales/<locale>/errors.ts. */
export const emailField = z.string('EMAIL_INVALID').trim().toLowerCase().max(254, 'EMAIL_INVALID').pipe(z.email('EMAIL_INVALID'));

const nicknameField = z.string('NICKNAME_FORMAT').trim().regex(/^[A-Za-z][A-Za-z0-9_]{2,19}$/, 'NICKNAME_FORMAT');

const birthYearField = z
  .union([z.string(), z.number()], 'BIRTH_YEAR_INVALID')
  .transform((value) => (/^\d{4}$/.test(String(value).trim()) ? Number(value) : Number.NaN))
  .refine((year) => year <= localYear() && year >= localYear() - 100, 'BIRTH_YEAR_INVALID');

const passwordField = z.string('PASSWORD_LENGTH').min(8, 'PASSWORD_LENGTH').max(128, 'PASSWORD_LENGTH');

export const signUpSchema = z.object({ nickname: nicknameField, email: emailField, birthYear: birthYearField, password: passwordField });
export const loginSchema = z.object({ email: emailField, password: z.string('PASSWORD_LENGTH').min(1, 'PASSWORD_LENGTH').max(200, 'PASSWORD_LENGTH') });
export const forgotSchema = z.object({ email: emailField });
export const resetSchema = z.object({ token: z.string('RESET_INVALID').min(20, 'RESET_INVALID').max(100, 'RESET_INVALID'), password: passwordField });
export const changePasswordSchema = z.object({ current: z.string('PASSWORD_WRONG').max(200, 'PASSWORD_WRONG'), password: passwordField });
export const logoutSchema = z.object({ all: z.boolean().optional() });
export const deleteAccountSchema = z.object({ password: z.string('PASSWORD_WRONG').max(200, 'PASSWORD_WRONG') });

export type SignUpInput = z.infer<typeof signUpSchema>;

/** The first guesses of anyone who tries to break in. */
const COMMON = new Set([
  'password', 'password1', 'password123', 'passw0rd', 'qwertyui', 'qwerty123', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm1', '1q2w3e4r', '1q2w3e4r5t', 'q1w2e3r4',
  'iloveyou', 'sunshine', 'football', 'baseball', 'superman', 'pokemon1', 'minecraft', 'minecraft1', 'admin123', 'welcome1', 'abcd1234', 'abc12345', 'letmein1',
  'uzbekistan', 'uzbekiston', "o'zbekiston", 'toshkent', 'tashkent', 'samarqand', 'parol123', 'parol1234', 'maktab123', 'salom123', 'onajonim', 'muhammad',
]);

export function passwordProblem(password: string, personal: string[]): 'PASSWORD_WEAK' | 'PASSWORD_PERSONAL' | null {
  const lower = password.toLowerCase();
  if (personal.some((value) => value.toLowerCase() === lower)) return 'PASSWORD_PERSONAL';
  // Short numbers are usually birthdays or phone numbers.
  if (COMMON.has(lower) || /^(.)\1+$/.test(password) || /^\d{1,11}$/.test(password)) return 'PASSWORD_WEAK';
  return null;
}

const RESERVED = new Set([
  'admin', 'administrator', 'moderator', 'support', 'yordam', 'root', 'system', 'mentor', 'kidscode', 'kids_code', 'official', 'rasmiy', 'payme', 'click', 'uzcard', 'humo', 'null', 'undefined',
]);
export const isReservedNickname = (nickname: string): boolean => RESERVED.has(nickname.toLowerCase());

/** One mailbox can be written in many ways: a+b@gmail.com and a.b@gmail.com reach the same person. */
export function sameMailbox(a: string, b: string): boolean {
  const canonical = (email: string): string => {
    const [name = '', domain = ''] = email.trim().toLowerCase().split('@');
    const base = name.split('+')[0] ?? '';
    return ['gmail.com', 'googlemail.com'].includes(domain) ? `${base.replaceAll('.', '')}@gmail.com` : `${base}@${domain}`;
  };
  return canonical(a) === canonical(b);
}
