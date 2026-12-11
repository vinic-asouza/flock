/** Shared PDF format helpers */

const APP_TIMEZONE = 'America/Sao_Paulo';

/**
 * YYYY-MM-DD no fuso America/Sao_Paulo — nomes de arquivo PDF.
 * Alinha com o “Gerado em” (não usar toISOString().split).
 */
export function formatDateForFilename(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/**
 * Texto seguro para Helvetica/WinAnsi: NFC + aspas tipográficas → ASCII.
 * Evita recuo fantasma em rótulos com ’ / “ / ”.
 */
export function sanitizePdfLabel(label: string): string {
  return String(label ?? '')
    .normalize('NFC')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/\u00A0/g, ' ')
    .replace(/^\s+/, '')
    .trimEnd();
}

export function formatDateSafe(date: string | null | undefined): string {
  if (!date) return '—';
  const raw = typeof date === 'string' ? date : String(date);
  const dateOnlyMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    return `${day}/${month}/${year}`;
  }
  const parsed = new Date(raw);
  if (isNaN(parsed.getTime())) return '—';
  const timeZone = raw.includes('T') ? APP_TIMEZONE : 'UTC';
  return parsed.toLocaleDateString('pt-BR', { timeZone });
}

export function calculateAgeSafe(birth: string | null | undefined): number | null {
  if (!birth) return null;
  try {
    const raw = birth.includes('T') ? birth.split('T')[0] : birth;
    const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    let date: Date;
    if (match) {
      const [, year, month, day] = match;
      date = new Date(parseInt(year, 10), parseInt(month, 10) - 1, parseInt(day, 10));
    } else {
      date = new Date(birth);
    }
    if (isNaN(date.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - date.getFullYear();
    const monthDiff = today.getMonth() - date.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < date.getDate())) {
      age--;
    }
    return age;
  } catch {
    return null;
  }
}

export function formatPhoneBR(phone: string | null | undefined): string {
  if (!phone) return '—';
  const numbers = phone.replace(/\D/g, '');
  if (numbers.length === 10) {
    return numbers.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
  }
  if (numbers.length === 11) {
    return numbers.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  }
  return phone;
}

export function dash(value: string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  return String(value);
}
