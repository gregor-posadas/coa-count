# Check protocol for the Part III counts, version 2.0

Written 3 Nov 2026, about 21:40 PT, by Claude for Gregor Posadas. Replaces version 1.1 (2 Nov 2026) for every report outside batch 1. Gregor chose this design on 3 Nov 2026 (21:20 to 21:24: count all reports, check one sample; "as accurate as possible"). Fixed here before anyone counts any sampled report. A person checks this text (Human check at the end).

## 1. What is being measured

For each COA annual audit report of a water district, the number of status entries in Part III ("Status of implementation of prior years' audit recommendations"), split by status: fully implemented, partially implemented, not implemented, on-going, other or unclear. Unit: one row per status entry, never split under one status (RULES_v5; Gregor, 1 Nov 2026).

## 2. Which reports

- Frame: the 1,385 reports in batch_plan.csv (MD5 94e042dd9a79bfe572da96f9e06327b9) outside batch 1 whose rows the rules did not settle, leaving out 26 with nothing to count (no Part III file, no Part III PDF, executive summary only, or Part III says there were no prior recommendations). List: frame_v2.csv.
- Batch 1 (100 reports) was checked under version 1.1 and is reported separately.

## 3. Claude's count (the automated count)

- Fixed for all 1,385: instructions claude_counting_instructions_v03.md (MD5 ac00de827134869d5a09a7346c33c49c; only file paths change between runs), Claude helper agents with model "sonnet", page images at 1,200 px long side, the counting fields in that file, and no access to rules output, COA totals as targets, or human counts.
- The model ID and run dates are recorded with every output.
- If anything in this setup changes after the sample is scored, the changed setup needs its own fresh check sample.

## 4. The human-check sample

- 150 reports drawn at random from the frame by draw_sample_v2.py (seed 20261103), stratified by read method (Word table, PDF text layer, OCR) and year group (2014-16, 2017-19, 2020-22, 2023-24). Proportional allocation with at least 3 per stratum. List and weights: sample_v2.csv.
- Gregor and Marren each count all 150, independently and blind. Each uses their own personal link on the counting page, in their own random order. Neither sees the other's counts or Claude's counts until both are finished.
- Claude counts the same 150 first, with the fixed setup, and does not see the human counts.

## 5. Reference count

1. Where Gregor's and Marren's counts agree (total and split), that is the reference count.
2. Where they disagree, they review the report together against the page images and agree a count. That consensus review sets the reference count. Each review saves both reviewers, the count chosen and the reason.

## 6. Pass mark for Claude's count

- Claude's count matches the reference when total and split are equal.
- PASS: at most 7 mismatches in 150. With 7 of 150, the 95% Clopper-Pearson upper bound on the error rate is below 10%.
- If PASS: Claude counts the remaining 1,235 reports with the same setup.
- If FAIL: counting stops. The cause is found and written down. Any change to the setup is checked on a new random sample of 150 from reports not yet used.

## 7. Extra checks on the full set (to lower the error that remains)

A report goes on the review list when any of these holds:
- Claude's total differs from COA's own stated total (where the report gives one).
- Claude's total differs from the rules' count (where the rules read rows).
- Claude wrote a doubt, or marked no table, or the page set may be incomplete.
Flagged reports are reviewed against the page images, and the reviewed count replaces Claude's. In the sample, Claude's mismatches are also reviewed. The final dataset uses the reference count for sampled reports and the reviewed count for flagged reports. Who reviews flagged reports, and how many get a second reviewer, is set before the flagged list is drawn up.

## 8. What will be reported

- Agreement between Gregor and Marren before review (share of the 150 with equal total and split).
- Each person's agreement with the reference.
- Claude's agreement with the reference, raw and weighted to the frame, with 95% intervals.
- The share of the full set flagged and the share of flagged reports changed by review.
- Every review: report, counts, choice, reviewers, reason.

## 9. Record and provenance

- Counting page: https://gregor-posadas.github.io/coa-count/ (repo gregor-posadas/coa-count). The commit used when counting starts and when it is scored is recorded in the log (this protocol: the commit that added it).
- Counts and reviews: Google Sheet "COA count records", append-only, with a dated CSV copy and MD5 at each scoring step.
- Page images shown to counters and to Claude: archived with MD5s, as in version 1.1.
- Claude's outputs: one JSON per report, with model and run details, archived with MD5s.

## Human check

| What to check | Result | Initials and date |
|---|---|---|
| Gregor agrees with sections 4 to 7 before counting starts | | |
| Sample list matches a rerun of draw_sample_v2.py | | |

## Change log

- 2.0 (3 Nov 2026): first version of the whole-set design. Note on order: the sample was drawn at about 21:35 PT with the seed and script above, a few minutes before this text was finished. The draw is fully determined by the seed, the script and the frame, and no one had counted any sampled report.
