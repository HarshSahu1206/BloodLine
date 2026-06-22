import { parsePhoneNumberFromString } from 'libphonenumber-js';

/**
 * Validate a phone number string and return it in E.164 format.
 * Throws an error if invalid.
 */
export function validatePhone(value: string): string {
  // Allow optional leading +
  const phone = parsePhoneNumberFromString(value);
  if (!phone || !phone.isValid()) {
    throw new Error('Invalid phone number');
  }
  return phone.format('E.164');
}
