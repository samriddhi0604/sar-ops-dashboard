import { daysBetween } from './clean.js';

export const OVERDUE_DAYS = 60;

export function filterJobs(jobs, f, ignore = []) {
  return jobs.filter((j) => !j.cancelled &&
    ['month', 'zone', 'branch', 'salesperson', 'mode', 'direction']
      .every((k) => ignore.includes(k) || !f[k] || j[k] === f[k]));
}

// Both look at things as they stood on the "as of" date: a later payment has not happened yet.
export const isPaid = (j, asOf) => Boolean(j.paymentDate) && j.paymentDate <= asOf;
export const isOverdue = (j, asOf) =>
  Boolean(j.invoiceDate) && !isPaid(j, asOf) && daysBetween(j.invoiceDate, asOf) > OVERDUE_DAYS;

export function summarise(jobs, asOf) {
  // Revenue and GP are billed figures: only jobs with an invoice date count.
  let revenue = 0, gp = 0, unbilledJobs = 0, unbilledRevenue = 0, unbilledGp = 0;
  let payDays = 0, paid = 0, overdue = 0, overdueValue = 0;
  for (const j of jobs) {
    if (j.invoiceDate) { revenue += j.revenue; gp += j.gp; }
    else { unbilledJobs++; unbilledRevenue += j.revenue; unbilledGp += j.gp; }
    if (j.invoiceDate && isPaid(j, asOf)) { payDays += daysBetween(j.invoiceDate, j.paymentDate); paid++; }
    if (isOverdue(j, asOf)) { overdue++; overdueValue += j.revenue; }
  }
  return {
    jobs: jobs.length, revenue, gp, unbilledJobs, unbilledRevenue, unbilledGp, paid, overdue, overdueValue,
    gpPct: revenue ? (gp / revenue) * 100 : null,
    avgPayDays: paid ? payDays / paid : null,
  };
}

export function groupBy(jobs, key, asOf) {
  const groups = new Map();
  for (const j of jobs) {
    if (!groups.has(j[key])) groups.set(j[key], []);
    groups.get(j[key]).push(j);
  }
  return [...groups].map(([name, list]) => ({ name, list, ...summarise(list, asOf) }));
}

export function exceptions(jobs, asOf) {
  return {
    negative: jobs.filter((j) => j.gp < 0).sort((a, b) => a.gp - b.gp),
    overdue: jobs.filter((j) => isOverdue(j, asOf)).sort((a, b) => a.invoiceDate.localeCompare(b.invoiceDate)),
    uninvoiced: jobs.filter((j) => j.status === 'Delivered' && !j.invoiceDate).sort((a, b) => b.revenue - a.revenue),
  };
}

// The filters after the user picks one value. Narrower picks must stay compatible
// with wider ones, otherwise the selection is silently empty.
export function nextFilters(filters, key, value, jobs) {
  const next = { ...filters, [key]: value };
  if (key === 'zone') next.branch = next.salesperson = '';
  if (key === 'branch') {
    next.salesperson = '';
    // A branch can be clicked while another zone is selected: follow the branch.
    if (value && next.zone) next.zone = jobs.find((j) => j.branch === value).zone;
  }
  return next;
}
