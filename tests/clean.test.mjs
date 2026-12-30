import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCSV, parseBookingDate, cleanShipments, bridge } from '../js/clean.js';
import { summarise, filterJobs, exceptions, nextFilters } from '../js/metrics.js';

const raw = parseCSV(readFileSync(new URL('../data/shipments.csv', import.meta.url), 'utf8'));
const { jobs, issues } = cleanShipments(raw);
const count = (id) => issues.find((i) => i.id === id).rows.length;

test('reads every row and removes exact duplicates', () => {
  assert.equal(raw.length, 1530);
  assert.equal(count('duplicates'), 30);
  assert.equal(jobs.length, 1500);
  assert.equal(new Set(jobs.map((j) => j.jobNo)).size, 1500);
});

test('day/month order', () => {
  assert.equal(parseBookingDate('09/19/2026', '2026-09-26').date, '2026-09-19');
  assert.equal(parseBookingDate('09/10/2026', '2026-09-16').date, '2026-09-10'); // invoice decides
  assert.equal(parseBookingDate('09/10/2026', '2026-10-20').date, '2026-10-09');
  assert.equal(parseBookingDate('09/12/2026', '2026-09-15').date, '2026-09-12'); // December is outside the extract
  assert.equal(parseBookingDate('09/10/2026', null).ambiguous, true);
});

test('cleaned data is consistent', () => {
  assert.ok(jobs.every((j) => j.bookingDate >= '2026-09-01' && j.bookingDate <= '2026-11-30'));
  assert.equal(new Set(jobs.map((j) => j.salesperson)).size, 24);
  assert.equal(new Set(jobs.map((j) => `${j.branch}|${j.zone}`)).size, 12);
  assert.ok(jobs.filter((j) => !j.cancelled).every((j) => j.revenue / j.cost < 1.5 && j.revenue / j.cost > 0.75));
});

test('bridge ends on the same totals as the dashboard', () => {
  const clean = summarise(filterJobs(jobs, {}), '2026-12-15');
  const last = bridge(raw, jobs).at(-1);
  assert.equal(last.revenue, clean.revenue);
  assert.equal(last.gp, clean.gp);
  assert.equal(last.allRevenue, clean.revenue + clean.unbilledRevenue);
  const first = bridge(raw, jobs)[0];
  assert.deepEqual([first.allRevenue, first.allGp], [371488560, 53121330]);
  assert.equal(last.rows, clean.jobs);
});

test('exceptions obey their definitions', () => {
  const e = exceptions(filterJobs(jobs, {}), '2026-12-15');
  assert.ok(e.negative.every((j) => j.gp < 0));
  assert.ok(e.overdue.every((j) => j.invoiceDate < '2026-10-16' && !j.paymentDate));
  assert.equal(e.uninvoiced.length, 18);
});

test('every bridge step has finite totals', () => {
  for (const step of bridge(raw, jobs)) {
    assert.ok(Number.isFinite(step.revenue) && Number.isFinite(step.gp), step.step);
  }
});

test('revenue and GP are billed only; unbilled value is separate', () => {
  const s = summarise(filterJobs(jobs, {}), '2026-12-15');
  assert.deepEqual([s.revenue, s.gp], [320723790, 49264900]);
  assert.deepEqual([s.unbilledJobs, s.unbilledRevenue, s.unbilledGp], [136, 32624060, 4687120]);
  assert.equal(s.jobs, 1385);
});

test('ageing ignores payments made after the as-of date', () => {
  const s = summarise(filterJobs(jobs, {}), '2026-11-30');
  assert.equal(s.overdue, 114);
  assert.equal(s.avgPayDays.toFixed(1), '38.6');
});

test('picking a branch outside the selected zone moves the zone with it', () => {
  const f = nextFilters({ zone: 'West', salesperson: 'Priya Nair' }, 'branch', 'Delhi', jobs);
  assert.deepEqual([f.zone, f.branch, f.salesperson], ['North', 'Delhi', '']);
  const s = summarise(filterJobs(jobs, f), '2026-12-15');
  assert.equal(s.jobs, 109);
  assert.equal((s.revenue / 1e7).toFixed(2), '2.69');
});
