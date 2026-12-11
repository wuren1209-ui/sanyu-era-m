// src/core/timeService.js
export function taipeiDay(nowMs = Date.now()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date(nowMs));

  const y = parts.find(p => p.type === "year")?.value || "2026";
  const m = parts.find(p => p.type === "month")?.value || "01";
  const d = parts.find(p => p.type === "day")?.value || "01";
  return `${y}-${m}-${d}`;
}

export function getTaipeiResetInfo(nowMs = Date.now()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date(nowMs));

  const y = Number(parts.find(p => p.type === "year")?.value || 2026);
  const m = Number(parts.find(p => p.type === "month")?.value || 1);
  const d = Number(parts.find(p => p.type === "day")?.value || 1);
  const dayKey = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  const nextMidnightUtcMs = Date.UTC(y, m - 1, d + 1, 0, 0, 0) - 8 * 3600 * 1000;
  const remainSec = Math.max(0, Math.floor((nextMidnightUtcMs - nowMs) / 1000));

  const hh = String(Math.floor(remainSec / 3600)).padStart(2, "0");
  const mm = String(Math.floor((remainSec % 3600) / 60)).padStart(2, "0");
  const ss = String(remainSec % 60).padStart(2, "0");

  return {
    dayKey,
    remainSec,
    countdownText: `${hh}:${mm}:${ss}`,
    isNearReset: remainSec <= 600
  };
}
