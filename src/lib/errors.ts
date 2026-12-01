/**
 * Normalizes Supabase / network / RPC errors into translatable codes.
 * RPCs raise "ricota:<code>"; auth errors expose `code`.
 */
export interface AppError {
  code: string;
  /** i18n key under `errors.` */
  key: string;
  retryable: boolean;
}

const RPC_CODES = new Set([
  'not_authenticated',
  'forbidden',
  'not_gm',
  'invalid_name',
  'invalid_amount',
  'invalid_condition',
  'invalid_combatant',
  'campaign_not_found',
  'gm_cannot_join_as_player',
  'gm_cannot_leave',
  'character_not_owned',
  'character_in_other_campaign',
  'character_not_in_campaign',
  'not_a_member',
  'encounter_not_found',
  'encounter_already_active',
  'encounter_ended',
  'combatant_not_found',
  'no_combatants',
  'not_your_turn',
  'gm_only_progress',
  'invite_code_exhausted',
  'not_seated',
  'invalid_loot',
  'inventory_full',
]);

const AUTH_CODES: Record<string, string> = {
  invalid_credentials: 'invalidCredentials',
  email_not_confirmed: 'emailNotConfirmed',
  user_already_exists: 'userExists',
  email_exists: 'userExists',
  weak_password: 'weakPassword',
  over_email_send_rate_limit: 'rateLimited',
  over_request_rate_limit: 'rateLimited',
  same_password: 'samePassword',
  session_not_found: 'sessionExpired',
  refresh_token_not_found: 'sessionExpired',
  flow_state_not_found: 'resetLinkExpired',
  otp_expired: 'resetLinkExpired',
};

const read = (value: unknown, key: string): string | undefined => {
  if (value && typeof value === 'object' && key in value) {
    const v = (value as Record<string, unknown>)[key];
    return typeof v === 'string' ? v : undefined;
  }
  return undefined;
};

export function toAppError(error: unknown): AppError {
  const message = read(error, 'message') ?? (typeof error === 'string' ? error : '');
  const code = read(error, 'code');

  const rpc = /ricota:([a-z_]+)/.exec(message);
  if (rpc?.[1] && RPC_CODES.has(rpc[1])) return { code: rpc[1], key: `errors.${rpc[1]}`, retryable: false };

  if (code && AUTH_CODES[code]) return { code, key: `errors.${AUTH_CODES[code]}`, retryable: false };
  if (/invalid login credentials/i.test(message))
    return { code: 'invalid_credentials', key: 'errors.invalidCredentials', retryable: false };

  if (
    /network request failed|failed to fetch|networkerror|load failed|timed? ?out/i.test(message) ||
    read(error, 'name') === 'AuthRetryableFetchError'
  ) {
    return { code: 'network', key: 'errors.network', retryable: true };
  }
  if (code === '42501' || /permission denied|row-level security/i.test(message)) {
    return { code: 'forbidden', key: 'errors.forbidden', retryable: false };
  }
  if (code === '23514' || code === '22023' || /violates check constraint/i.test(message)) {
    return { code: 'invalid', key: 'errors.invalidData', retryable: false };
  }
  if (code === 'PGRST116') return { code: 'not_found', key: 'errors.notFound', retryable: false };
  return { code: code ?? 'unknown', key: 'errors.unknown', retryable: true };
}

/** Throws the error of a Supabase response; a missing row is an error too. */
export function unwrap<R extends { data: unknown; error: unknown }>(result: R): NonNullable<R['data']> {
  if (result.error) throw result.error;
  if (result.data === null) throw Object.assign(new Error('not found'), { code: 'PGRST116' });
  return result.data as NonNullable<R['data']>;
}

/** Auth responses: throw on error, otherwise return the (possibly partial) data. */
export function unwrapAuth<R extends { data: unknown; error: unknown }>(result: R): R['data'] {
  if (result.error) throw result.error;
  return result.data;
}

/** Like unwrap, but an absent row (maybeSingle) is a valid `null`. */
export function unwrapMaybe<R extends { data: unknown; error: unknown }>(result: R): R['data'] | null {
  if (result.error) throw result.error;
  return result.data;
}
