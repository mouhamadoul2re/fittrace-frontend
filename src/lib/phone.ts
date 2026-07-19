/** Ne garde que les chiffres (et un éventuel "+" initial) — `type="tel"` n'empêche pas la saisie de texte. */
export function sanitizePhoneInput(value: string): string {
  const plus = value.startsWith('+') ? '+' : '';
  const digits = value.replace(/\D/g, '');
  return plus + digits;
}
