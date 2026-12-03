/** Numéro partiellement masqué : +224 622 •• •• 33. */
export function telMasque(phone: string | null | undefined): string {
  const d = (phone ?? '').replace(/\D/g, '').replace(/^224/, '');
  return /^\d{9}$/.test(d) ? `+224 ${d.slice(0, 3)} •• •• ${d.slice(7)}` : '';
}
