import { toAppError, unwrap, unwrapMaybe } from '@/lib/errors';

describe('toAppError', () => {
  it('maps RPC machine codes', () => {
    expect(toAppError({ message: 'ricota:campaign_not_found', code: 'P0002' })).toMatchObject({
      key: 'errors.campaign_not_found',
      retryable: false,
    });
  });
  it('maps auth errors', () => {
    expect(toAppError({ code: 'invalid_credentials', message: 'Invalid login credentials' }).key).toBe(
      'errors.invalidCredentials',
    );
  });
  it('treats network failures as retryable', () => {
    expect(toAppError(new TypeError('Network request failed'))).toMatchObject({
      code: 'network',
      retryable: true,
    });
  });
  it('maps RLS / permission errors', () => {
    expect(toAppError({ code: '42501', message: 'permission denied for table characters' }).key).toBe(
      'errors.forbidden',
    );
  });
});

describe('unwrap', () => {
  it('returns data, throws errors and missing rows', () => {
    expect(unwrap({ data: 1, error: null })).toBe(1);
    expect(() => unwrap({ data: null, error: { message: 'x' } })).toThrow();
    expect(() => unwrap({ data: null, error: null })).toThrow('not found');
    expect(unwrapMaybe({ data: null, error: null })).toBeNull();
  });
});
