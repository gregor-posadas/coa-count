"""Draw the human-check sample for Check protocol 2.0 (3 Nov 2026).
Frame: reports in batch_plan.csv outside batch 1 whose status is not one of the four 'nothing to count' statuses.
Strata: read method (Word table, PDF text layer, OCR) x year group (2014-16, 2017-19, 2020-22, 2023-24).
Allocation: proportional to stratum size, at least 3 per stratum, total 150 (largest remainder).
Seed 20261103. Output: sample_v2.csv (report_id, stratum, frame size, sample size, weight) and frame_v2.csv.
Usage: python3 -I draw_sample_v2.py BATCH_PLAN_CSV OUT_DIR"""
import csv, sys, random, math, collections
plan, out = sys.argv[1], sys.argv[2]
N_TOTAL, MIN_PER, SEED = 150, 3, 20261103
EXCLUDE = {'no Part III file found', 'pdf only, no Part III PDF found',
           'zip holds only the executive summary and action plan forms, no audit report',
           'no prior-year recommendations (Part III says none)'}
def yg(y):
    y = int(y); return '2014-16' if y <= 2016 else '2017-19' if y <= 2019 else '2020-22' if y <= 2022 else '2023-24'
rows = [r for r in csv.DictReader(open(plan)) if r['batch'] != '1' and r['status'] not in EXCLUDE]
for r in rows: r['stratum'] = f"{r['read_method'] or 'none'} | {yg(r['year'])}"
strata = collections.defaultdict(list)
for r in sorted(rows, key=lambda r: r['report_id']): strata[r['stratum']].append(r)
N = sum(len(v) for v in strata.values())
alloc = {s: MIN_PER for s in strata}
rest = N_TOTAL - MIN_PER * len(strata)
quota = {s: len(v) / N * rest for s, v in strata.items()}
for s in strata: alloc[s] += int(quota[s])
left = N_TOTAL - sum(alloc.values())
for s in sorted(strata, key=lambda s: -(quota[s] - int(quota[s])))[:left]: alloc[s] += 1
rng = random.Random(SEED)
sample = []
for s in sorted(strata):
    pick = rng.sample(strata[s], min(alloc[s], len(strata[s])))
    for r in sorted(pick, key=lambda r: r['report_id']):
        sample.append({'report_id': r['report_id'], 'district': r['district'], 'year': r['year'], 'read_method': r['read_method'],
                       'stratum': s, 'stratum_frame_n': len(strata[s]), 'stratum_sample_n': alloc[s],
                       'weight': round(len(strata[s]) / alloc[s], 4), 'batch': r['batch'], 'status': r['status']})
with open(f'{out}/sample_v2.csv', 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(sample[0])); w.writeheader(); w.writerows(sample)
with open(f'{out}/frame_v2.csv', 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['report_id', 'stratum'])
    for r in sorted(rows, key=lambda r: r['report_id']): w.writerow([r['report_id'], r['stratum']])
print('frame', N, 'sample', len(sample))
for s in sorted(strata): print(f'{s:28s} frame {len(strata[s]):4d} sample {alloc[s]:3d}')
