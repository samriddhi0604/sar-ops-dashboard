// Writes data/shipments_cleaned.csv (original and cleaned values) for cross-checking.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseCSV, cleanShipments } from '../js/clean.js';

const file = (name) => new URL(`../data/${name}`, import.meta.url);
const raw = parseCSV(readFileSync(file('shipments.csv'), 'utf8'));
const { jobs } = cleanShipments(raw);

const head = ['csv_line', 'job_no', 'counted_as_job', 'counted_as_billed', 'excluded_reason', 'flags',
  'booking_date_raw', 'booking_date_clean', 'zone_raw', 'zone_clean', 'salesperson_raw', 'salesperson_clean',
  'branch', 'currency', 'revenue_raw', 'cost_raw', 'revenue_inr', 'cost_inr', 'gp_inr',
  'invoice_date_raw', 'payment_date_raw', 'status'];
const quote = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : v);

const seen = new Set();
let next = 0;
const rows = raw.map((r) => {
  const key = Object.keys(r).filter((k) => k !== 'line').map((k) => r[k]).join('|');
  const duplicate = seen.has(key);
  seen.add(key);
  const j = duplicate ? null : jobs[next++];
  const reason = duplicate ? 'duplicate' : j.cancelled ? 'cancelled' : '';
  return [r.line, r.job_no, reason ? 'no' : 'yes', !reason && j.invoiceDate ? 'yes' : 'no', reason,
    j ? j.flags.join('; ') : '', r.booking_date, j?.bookingDate ?? '', r.zone, j?.zone ?? '',
    r.salesperson, j?.salesperson ?? '', r.branch, r.currency, r.revenue, r.cost,
    j?.revenue ?? '', j?.cost ?? '', j?.gp ?? '', r.invoice_date, r.payment_date, r.status];
});

writeFileSync(file('shipments_cleaned.csv'), [head, ...rows].map((r) => r.map(quote).join(',')).join('\n') + '\n');
