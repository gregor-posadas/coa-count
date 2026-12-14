# COA Part III count

A data-entry page for counting the status entries in Part III ("Status of implementation of prior years' audit recommendations") of Commission on Audit (COA) annual audit reports of Philippine water districts. Part of Gregor Posadas's PhD research at UC Berkeley.

## What it does

- Shows the Part III page images of one report on the left and a tally sheet on the right.
- Counters press keys to count: F, P, N, O, X (or 1 to 5) add one fully implemented, partially implemented, not implemented, on-going, or other/unclear entry. Shift takes one off. Z undoes. Enter saves. ] and [ move between reports.
- After both counters finish a batch, a review mode shows each counter only the reports where their count and the automated count differ, so they can settle them against the pages.

## Where the counts go

Counts are not stored in this repository. Each saved count is sent to a Google Sheet ("COA count records") through a small Google Apps Script web app (`apps_script/Code.gs`). The script only appends rows, so the Sheet keeps every saved version with the time and counter. A copy waits in the counter's browser until the Sheet confirms it.

Each counter opens a personal link with a private key. Since script 1.3 (13 Dec 2026) a request with no key is recorded as Gregor's, because he is now the only counter. Keys are kept in the Sheet, never here. A counter can only read back their own counts and the review data meant for them, which keeps the counting blind.

## What is public here

Only the page code, the batch lists and the page images. The images come from COA's published audit reports. No counts, keys, names or other records are kept in this repository.

## Files

- `index.html`, `style.css`, `app.js`: the page. `PAGE_VERSION` in `app.js` is saved with every count.
- `config.js`: the address of the Apps Script web app.
- `apps_script/Code.gs`: the script behind the Sheet.
- `batches/<batch>.json`: the reports in a batch and their page images. `batches/<batch>/img/<report>/`: the images. `batches/<batch>/MD5SUMS.txt`: their checksums.

## Use

Open `https://gregor-posadas.github.io/coa-count/?b=<batch>&k=<your key>`.

## Coding check page (check.html)

A second page for the blind human check of the model's coding of COA Part II findings (PhD COA district profiles work).

- `check.html`, `check.js`, `check.css`: one passage per screen with the coding questions beside it. Every answer is picked from the keyboard. The model's answers are never in this repository or on the page, so the check stays blind.
- `checks/<batch>.json`: the passages in a batch, cut from Part II of COA's published reports. `checks/<batch>/img/<item>/p-NN.jpg`: images of the report pages that hold each passage (110 dpi, rendered with PyMuPDF; Word files first laid out by LibreOffice). `checks/MD5SUMS.txt`: their checksums.
- Answers go to the same Sheet, tab `checks`, through `apps_script/Code.gs` (version 1.2 adds the `check` action). Rows are only appended.
- Open `https://gregor-posadas.github.io/coa-count/check.html?b=<batch>`. No key is needed since script 1.3: Gregor is the only checker, and a request with no key is recorded as his.

## Versions

- 1.0 (3 Nov 2026): ported from the batch 1 counting page (same layout and keys). Saving moved to a Google Sheet. Test batch of 3 reports from batch 1.
- Check page 1.0 (13 Dec 2026): coding check page and batch f1 (80 findings from the 30-report Opus 5.5 test run). Apps Script 1.2 adds the `check` action.
- Check page 1.1 and Apps Script 1.3 (13 Dec 2026): no key needed; requests without a key are recorded as Gregor's.
- Check page 1.2 (13 Dec 2026): shows images of the report pages by default, with the first words of the finding above them. `V` switches to the plain text cut.
- Check page 2.0 (13 Dec 2026): shorter form, 7 questions. Subject and the JV question dropped. Causes and constraints are asked once, and each is marked C (COA says it) or D (the district says it). Page images carry a green bar for the passage and yellow marks on words that often bring in the district's side. Pages are now located by matching the passage's opening words plus words from inside it, which fixed 5 items that had shown the executive summary.
