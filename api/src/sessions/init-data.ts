import { createHmac } from 'node:crypto';
import { z } from 'zod';
import { safeEqual } from '../common/signed-token.js';

const MAX_AGE_SECONDS = 24 * 60 * 60;

const userSchema = z.object({
  id: z.number().int(),
  first_name: z.string(),
  last_name: z.string().optional(),
  language_code: z.string().optional(),
});
export type TelegramUser = z.infer<typeof userSchema>;

/**
 * Checks what Telegram gave the Mini App and returns the person who opened it.
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
export function readInitData(
  initData: string,
  botToken: string,
  now = Date.now(),
): TelegramUser | null {
  const fields = new URLSearchParams(initData);
  const hash = fields.get('hash');
  if (!hash) return null;
  fields.delete('hash');

  const checkString = [...fields]
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const expected = createHmac('sha256', secret).update(checkString).digest('hex');
  if (!safeEqual(hash, expected)) return null;

  const age = now / 1000 - Number(fields.get('auth_date'));
  if (!(age < MAX_AGE_SECONDS)) return null;

  try {
    return userSchema.parse(JSON.parse(fields.get('user') ?? ''));
  } catch {
    return null;
  }
}
