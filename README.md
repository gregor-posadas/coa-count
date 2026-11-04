# COA Part III count

A data-entry page for counting the status entries in Part III ("Status of implementation of prior years' audit recommendations") of Commission on Audit (COA) annual audit reports of Philippine water districts. Part of Gregor Posadas's PhD research at UC Berkeley.

## What it does

- Shows the Part III page images of one report on the left and a tally sheet on the right.
- Counters press keys to count: F, P, N, O, X (or 1 to 5) add one fully implemented, partially implemented, not implemented, on-going, or other/unclear entry. Shift takes one off. Z undoes. Enter saves. ] and [ move between reports.
- After both counters finish a batch, a review mode shows each counter only the reports where their count and the automated count differ, so they can settle them against the pages.

## Where the counts go

Counts are not stored in this repository. Each saved count is sent to a Google Sheet ("COA count records") through a small Google Apps Script web app (`apps_script/Code.gs`). The script only appends rows, so the Sheet keeps every saved version with the time and counter. A copy waits in the counter's browser until the Sheet confirms it.

Each counter opens a personal link with a private key. The script refuses requests without a valid key. Keys are kept in the Sheet, never here. A counter can only read back their own counts and the review data meant for them, which keeps the counting blind.

## What is public here

Only the page code, the batch lists and the page images. The images come from COA's published audit reports. No counts, keys, names or other records are kept in this repository.

## Files

- `index.html`, `style.css`, `app.js`: the page. `PAGE_VERSION` in `app.js` is saved with every count.
- `config.js`: the address of the Apps Script web app.
- `apps_script/Code.gs`: the script behind the Sheet.
- `batches/<batch>.json`: the reports in a batch and their page images. `batches/<batch>/img/<report>/`: the images. `batches/<batch>/MD5SUMS.txt`: their checksums.

## Use

Open `https://gregor-posadas.github.io/coa-count/?b=<batch>&k=<your key>`.

## Versions

- 1.0 (3 Nov 2026): ported from the batch 1 counting page (same layout and keys). Saving moved to a Google Sheet. Test batch of 3 reports from batch 1.
