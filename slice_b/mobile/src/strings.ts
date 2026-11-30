// Every text the Slice B screens show, in ONE place.
// Feature 11 (French / Arabic) only has to translate this file.
import type { ConfirmationStatus } from './types';

export function formatAgo(minutesAgo: number): string {
  return minutesAgo < 1 ? 'just now' : `${minutesAgo} min ago`;
}

export const strings = {
  // Result card (feature 5)
  itsOpen: "It's open",
  itsClosed: "It's closed",
  sending: 'Sending...',
  thanks: (name: string, status: ConfirmationStatus) =>
    `Thanks! ${name} reported ${status}.`,

  // "Confirmed 12 min ago" label (feature 6)
  confirmed: (status: ConfirmationStatus, minutesAgo: number) =>
    `Confirmed ${status} ${formatAgo(minutesAgo)}`,
  notConfirmed: 'Not confirmed recently, call first',

  // Status screen
  statusTitle: 'Open pharmacies tonight',
  openCount: (n: number) => (n === 1 ? '1 pharmacy open now' : `${n} pharmacies open now`),
  nothingOpen: 'No pharmacy is open right now.',
  latestReports: 'Latest reports',
  noReports: 'No report yet.',
  reported: (status: ConfirmationStatus, minutesAgo: number) =>
    `reported ${status} ${formatAgo(minutesAgo)}`,

  // Coverage screen (feature 7)
  coverageTitle: 'Coverage tonight',
  uncoveredSentence: (pct: number, km: number) =>
    `${pct}% of the area has no on-duty pharmacy within ${km} km tonight.`,
  legendCovered: (km: number) => `Within ${km} km of an open pharmacy`,
  legendUncovered: (km: number) => `No open pharmacy within ${km} km`,

  // Tabs and errors
  tabStatus: 'Status',
  tabCoverage: 'Coverage',
  serverError: (message: string) => `Cannot reach the server: ${message}`,
};
