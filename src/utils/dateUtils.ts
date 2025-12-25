/**
 * Date utility functions
 */

export function toDate(date: Date | string): Date {
  if (date instanceof Date) {
    return date;
  }
  return new Date(date);
}

export function formatDate(date: Date | string, formatStr: string = 'MMM dd, yyyy'): string {
  const d = toDate(date);
  // Simple date formatting (you can use date-fns format function)
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

