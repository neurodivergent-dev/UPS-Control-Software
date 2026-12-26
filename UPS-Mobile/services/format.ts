/** A number with the decimal mark of the language, or dashes when there is no reading. */
export const show = (value: number | null, decimals: number, language: string) =>
  value === null ? '--' : language.startsWith('tr') ? value.toFixed(decimals).replace('.', ',') : value.toFixed(decimals);

/** Shows "9 gün", "1 sa 5 dk", "12 dk" or "40 sn" in the current language. */
export const formatDuration = (ms: number, language: string) => {
  const tr = language.startsWith('tr');
  const minutes = Math.floor(ms / 60000);
  const days = Math.floor(minutes / 1440);
  if (minutes < 1) return `${Math.max(1, Math.round(ms / 1000))} ${tr ? 'sn' : 's'}`;
  if (minutes < 60) return `${minutes} ${tr ? 'dk' : 'min'}`;
  if (days) return tr ? `${days} gün` : `${days} ${days === 1 ? 'day' : 'days'}`;
  return `${Math.floor(minutes / 60)} ${tr ? 'sa' : 'h'}${minutes % 60 ? ` ${minutes % 60} ${tr ? 'dk' : 'min'}` : ''}`;
};
