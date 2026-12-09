import { describe, expect, it } from 'vitest';
import { firstInvalidField, serverFieldErrors, validateLogin } from './login-logic';

describe('validateLogin', () => {
  it.each([
    ['sara@univerwin.dz', 'secret', {}],
    ['  sara@univerwin.dz ', 'secret', {}],
    ['sara@', 'secret', { email: 'Adresse e-mail invalide.' }],
    ['', 'secret', { email: 'Adresse e-mail invalide.' }],
    ['sara@univerwin.dz', '', { password: 'Mot de passe requis.' }],
    ['sara@', '', { email: 'Adresse e-mail invalide.', password: 'Mot de passe requis.' }],
  ])('%j / %j', (email, password, expected) => {
    expect(validateLogin({ email, password })).toEqual(expected);
  });
});

describe('serverFieldErrors', () => {
  it('maps body paths to fields and keeps the first message', () => {
    const error = {
      code: 'validation_failed',
      errors: [
        { path: 'body.password', message: 'Trop court' },
        { path: 'body.email', message: 'Invalide' },
        { path: 'body.email', message: 'Autre' },
        { path: 'body.other', message: 'Ignoré' },
      ],
    };
    expect(serverFieldErrors(error)).toEqual({ password: 'Trop court', email: 'Invalide' });
  });

  it.each([[null], [new TypeError('x')], [{ code: 'invalid_credentials' }]])(
    'gives nothing for %j',
    (error) => {
      expect(serverFieldErrors(error)).toEqual({});
    },
  );
});

describe('firstInvalidField', () => {
  it.each([
    [{ email: 'x', password: 'y' }, 'email'],
    [{ password: 'y' }, 'password'],
    [{}, null],
  ])('%j → %s', (errors, expected) => {
    expect(firstInvalidField(errors)).toBe(expected);
  });
});
