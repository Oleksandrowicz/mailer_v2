/** Ukrainian plural forms: one / few / many (1 лист, 2 листи, 5 листів). */
export function plural(count: number, forms: readonly [one: string, few: string, many: string]): string {
  const abs = Math.abs(count);
  const last = abs % 10;
  const lastTwo = abs % 100;
  if (last === 1 && lastTwo !== 11) return forms[0];
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return forms[1];
  return forms[2];
}

export function countLabel(count: number, forms: readonly [string, string, string]): string {
  return `${new Intl.NumberFormat("uk-UA").format(count)} ${plural(count, forms)}`;
}
