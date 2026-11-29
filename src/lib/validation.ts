import type { TFunction } from 'i18next';
import type { z } from 'zod';

/** Validates a value and returns a translated message for the first issue. */
export function fieldError<T>(schema: z.ZodType<T>, value: unknown, t: TFunction): string | null {
  const result = schema.safeParse(value);
  if (result.success) return null;
  const message = result.error.issues[0]?.message ?? 'invalid';
  return t(`validation.${message}`, { defaultValue: t('validation.invalid') });
}
