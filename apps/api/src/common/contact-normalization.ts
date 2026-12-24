import { createHash } from 'node:crypto';
import { BadRequestException } from '@nestjs/common';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type NormalizedContact = {
  email: string;
  phone: string;
};

export function normalizeEmail(value: string) {
  const email = value.trim().toLowerCase();
  if (!email || !EMAIL_PATTERN.test(email) || email.length > 320) {
    throw new BadRequestException('A valid email address is required');
  }
  return email;
}

export function normalizePhone(value: string) {
  const raw = value.trim();
  const hasInternationalPrefix = raw.startsWith('+') || raw.startsWith('00');
  const digits = raw.replace(/\D/g, '');
  const normalizedDigits = raw.startsWith('00') ? digits.slice(2) : digits;
  if (!hasInternationalPrefix || normalizedDigits.length < 8 || normalizedDigits.length > 15) {
    throw new BadRequestException('Phone must use an international country code');
  }
  return `+${normalizedDigits}`;
}

export function normalizeContact(email: string, phone: string): NormalizedContact {
  return { email: normalizeEmail(email), phone: normalizePhone(phone) };
}

export function contactFingerprint(contact: NormalizedContact) {
  return createHash('sha256').update(`${contact.email}|${contact.phone}`).digest('hex');
}
