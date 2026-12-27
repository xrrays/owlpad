// Calendar days are local civil dates, not UTC timestamps. Use local noon for
// formatting so a time-zone change or daylight saving cannot shift a stored day.
export const monthNames = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC']
export function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0, 12).getDate()
}
export function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`
}
export function localDay(now = new Date()) {
  return dateKey(now.getFullYear(),now.getMonth()+1,now.getDate())
}
export function isJournalDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y,m,d] = value.split('-').map(Number)
  return y>=1900 && y<=9999 && m>=1 && m<=12 && d>=1 && d<=daysInMonth(y,m)
}
export function journalId(date: string) { return 'journal-'+date }
export function formatDay(date: string, options: Intl.DateTimeFormatOptions) {
  return new Date(date+'T12:00:00').toLocaleDateString('en-US',options)
}
export const fullDay = (date: string) => formatDay(date,{weekday:'long',month:'long',day:'numeric',year:'numeric'})
