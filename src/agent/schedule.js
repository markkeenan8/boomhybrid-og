export function scheduledRuns({ now = new Date(), timeZone = 'Europe/London', allowedDays = [1, 2, 3, 4], hour = 9, minute = 0 }) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(fields.weekday);
  return allowedDays.includes(day) && Number(fields.hour) === hour && Number(fields.minute) === minute;
}

export class MonthlyBudget {
  constructor({ limit, used = 0 }) { this.limit = limit; this.used = used; }
  canSpend(amount = 1) { return Number.isFinite(amount) && amount >= 0 && this.used + amount <= this.limit; }
  record(amount = 1) { if (!this.canSpend(amount)) throw new Error('Budget limit exceeded.'); this.used += amount; }
}
