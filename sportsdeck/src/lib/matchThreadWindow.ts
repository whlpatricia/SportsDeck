const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MATCH_THREAD_WINDOW_DAYS = 14;
const MATCH_THREAD_WINDOW_MS = MATCH_THREAD_WINDOW_DAYS * MS_PER_DAY;

export function getMatchThreadWindow(matchDate: Date) {
  return {
    opensAt: new Date(matchDate.getTime() - MATCH_THREAD_WINDOW_MS),
    closesAt: new Date(matchDate.getTime() + MATCH_THREAD_WINDOW_MS),
  };
}

export function isMatchThreadOpen(matchDate: Date, at: Date = new Date()) {
  const { opensAt, closesAt } = getMatchThreadWindow(matchDate);
  return at >= opensAt && at <= closesAt;
}
