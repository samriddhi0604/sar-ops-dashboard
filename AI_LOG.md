# AI log

Built with Claude Code.

## Prompts

Prompts 1, 2 and 4 are reworded for clarity.

1. > Review the assignment and explain what it requires in plain language. Then complete the assignment based on those requirements.

   (with links to the brief and the dataset)

2. > Show me where the work is built and walk me through how I can verify it myself. Flag the biggest roadblocks and explain what still needs to be resolved.

3. A review of the first version (excerpt):

   > The Revenue card includes unbilled jobs. The brief defines the field as billed revenue [...]
   > Historical ageing misses invoices paid after the selected date. [...]
   > The before/after table compares mixed currencies with INR.

4. > Please ask for my approval before pushing any changes. For now, create a separate local branch and don’t push anything. Once I approve, push the work incrementally in small, focused commits.

5. A bug report from testing the live demo (excerpt):

   > Reproduced on the live demo: Select West, then click Delhi in the Branches table. Delhi has 109 jobs and ₹2.69 crore billed revenue, but the dashboard shows 0 jobs and ₹0. The click keeps West selected and adds a hidden, incompatible Delhi filter. [...] update the zone to match the clicked branch and clear the salesperson. Retest that exact sequence.

## Where the AI got something wrong

**1. December accepted as a booking month.** While profiling dates, Claude's script
allowed months 9 to 12, although the extract covers September to November. Dates
such as `09/12/2026` were read as 9 December instead of 12 September. Noticed
because the script reported a latest booking date of 9 December, and listed a job
invoiced in September for a December booking. Fixed by limiting the window to
September–November; there is now a test for this case.

**2. Before/after bridge showed `NaN` GP while all tests passed.** One step mixed
cleaned jobs (no currency field) with a function that looks up currency. The test
only checked the final row. Noticed by printing the whole table. Fixed, and a test
now checks every step.

**3. Unbilled jobs counted as revenue.** The brief says "billed revenue", but the
first version added every non-cancelled job (₹35.33 Cr instead of ₹32.07 Cr).
Found when I reviewed the dashboard against the brief.

**4. Ageing ignored the "as of" date for payments.** Any payment date, even a later
one, removed a job from overdue: 76 shown at 30 Nov instead of 114. The default
date hid it. Found in my review by changing the date.

**5. Misleading before/after comparison.** The "before" figure added USD and AED to
INR as if they were the same, showing revenue up 3% when like-for-like billed
revenue fell 4.5%. Found in my review.

**6. Pushed without asking.** The AI pushed the company's dataset to a public
branch without checking with me first.

**7. Hidden filter emptied the dashboard.** Clicking a branch outside the selected
zone kept both filters and showed 0 jobs. The automated tests missed it; found by
clicking through the live demo.

## What helped

Profiling every column before writing rules: it found the month-first dates, the
extra-zero amounts and an exchange rate per currency. Headline totals were checked
with a second, separate Python calculation that matched (1,385 jobs, all-job
revenue ₹353,347,850, GP ₹53,952,020).
