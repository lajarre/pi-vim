# render benchmark: visual selection

Two comparisons: the cost of adding selection paint, then the cost of fixing
repeated end-line segmentation. These measure rendering, not keystrokes, render
frequency, terminal IO or individual-frame latency tails. No idle-frame cache
or short-circuit is introduced.

## builds and harness

[script/render-compare.ts](../../script/render-compare.ts) imports `PIVIM_ENTRY`
(default `index.ts`) and drives public editor methods. Both builds use the
same installed peers, without an install or another worktree. A stub terminal
has 40 rows; hardware cursor writes are no-ops. Borders and labels use ANSI
colors, selection uses a background color, and all editors are focused.
Construction, input and fixture setup are outside the timed loop. Returned
row counts are consumed. Each JSON result includes fixture keys, UTF-16 size,
widths, mode, batch samples, median and p95 in microseconds per render.

| comparison | base | head | purpose |
| --- | --- | --- | --- |
| initial highlight | `10322c0` | `790fea9` (runtime identical to `690f4cc`) | immediately before selection paint vs paint plus its integration fixes |
| bounded selection work | `36476ab` | `92bd06c` | complete intake before review fixes vs prepared selection range and allocation-free ANSI offset scanning |

The second comparison also includes the history-edit fix; that path does not
run in the measured render loop. It does **not** isolate or claim render
improvements from history recall or label positioning. Those features are
already in both builds of that comparison.

The first seven fixtures reproduce the original highlight harness; the last
four expose repeated end-line work and provide normal-mode controls:

| fixture | input / selection | widths |
| --- | --- | --- |
| `insert_80_long` | `word0` through `word399`, space-separated; 3,089 UTF-16 units | 80 |
| `visual_5_lines` | five lines: `lineN ` + six copies of `draft word `; 364 units; select through last line end | 80 |
| `visual_line_400_words` | same 400-word draft, whole-line selection | 80 |
| `normal_80_long` | same draft, normal mode | 80 |
| `ex_80_long` | same draft, `:config` label | 80 |
| `insert_resize_79_80` | same draft, alternate widths; footer-cache miss path | 79/80 |
| `visual_unicode_20` | 40 copies of `alpha 中é😀 β `; 560 units; whole string selected | 20 |
| `visual_one_4096`, `visual_one_16384` | unbroken ASCII `x` line; select only its first character | 80 |
| `normal_4096`, `normal_16384` | same unbroken lines, normal-mode controls | 80 |

## measurement protocol — 2026-10-31

Both tables were remeasured against the rebuilt revisions above: Node
v24.15.0, darwin-arm64, pi-tui/coding-agent 0.78.0. Each comparison uses three
serial rounds in base/head, head/base, base/head order, without a concurrent
test process. Per fixture: 100 warmups, 30 batches of 20 renders (700 frames
per build per round). Values are medians of the three per-run medians and
p95s, in µs/render. These p95s describe **batch-average** cost, not frame tails.

The bounded counts replace the older initial-comparison protocol of five
rounds at 1000/60/100, allowing the same eleven fixtures on both comparisons
without an unbounded 16K pre-fix run. The tables are fresh observations, not
old measurements relabeled with new revision IDs.

## initial highlight evidence

| fixture | base median | base p95 | head median | head p95 | median change |
| --- | ---: | ---: | ---: | ---: | ---: |
| `insert_80_long` | 257.467 | 273.235 | 258.138 | 272.556 | +0.3% |
| `visual_5_lines` | 5.954 | 7.613 | 15.019 | 17.973 | +152.2% |
| `visual_line_400_words` | 254.871 | 269.429 | 524.144 | 550.787 | +105.7% |
| `normal_80_long` | 258.415 | 269.223 | 258.419 | 290.771 | +0.0% |
| `ex_80_long` | 259.421 | 302.371 | 255.923 | 273.585 | -1.3% |
| `insert_resize_79_80` | 346.460 | 577.810 | 343.331 | 573.348 | -0.9% |
| `visual_unicode_20` | 51.140 | 53.865 | 107.471 | 115.098 | +110.2% |
| `visual_one_4096` | 324.773 | 344.310 | 3195.679 | 3233.552 | +884.0% |
| `normal_4096` | 321.419 | 344.912 | 322.890 | 344.085 | +0.5% |
| `visual_one_16384` | 1308.985 | 1344.715 | 13035.396 | 13167.346 | +895.8% |
| `normal_16384` | 1308.944 | 1334.594 | 1316.338 | 1346.860 | +0.6% |

Active visual paint adds work: about 9.1 µs on five short lines and 269.3 µs
on the wrapped draft. This is not an optimization result. The one-character
selection on a 16K line originally adds about 11.7 ms; the next comparison
measures the fix for that repeated work. Insert/normal modes do not traverse
selection geometry; a focused regression test replaces both the selection
helper and host layout builder with throwing sentinels.

## bounded selection work

| fixture | base median | base p95 | head median | head p95 | median change |
| --- | ---: | ---: | ---: | ---: | ---: |
| `insert_80_long` | 254.123 | 271.190 | 254.750 | 268.998 | +0.2% |
| `visual_5_lines` | 13.742 | 16.446 | 11.858 | 15.117 | -13.7% |
| `visual_line_400_words` | 521.373 | 539.160 | 515.883 | 534.827 | -1.1% |
| `normal_80_long` | 258.619 | 294.983 | 258.629 | 300.069 | +0.0% |
| `ex_80_long` | 251.902 | 270.087 | 253.531 | 275.563 | +0.6% |
| `insert_resize_79_80` | 352.777 | 589.608 | 349.608 | 572.081 | -0.9% |
| `visual_unicode_20` | 106.373 | 118.735 | 105.690 | 114.833 | -0.6% |
| `visual_one_4096` | 3191.735 | 3238.321 | 851.290 | 866.490 | -73.3% |
| `normal_4096` | 319.306 | 334.633 | 325.023 | 346.104 | +1.8% |
| `visual_one_16384` | 13048.002 | 13298.400 | 3496.725 | 3539.879 | -73.2% |
| `normal_16384` | 1316.873 | 1349.033 | 1316.050 | 1353.635 | -0.1% |

The one-character case formerly segmented the entire end line once for each
of 12 visible rows. It now does that once per frame, independent of wrapping;
the regression test checks both lengths at widths 80/40/80. Endpoint ordering
is also prepared once. ANSI scanning uses sticky-regex `lastIndex`, not a
substring allocation per scanned character. No persistent cache or new
invalidation state is needed. Existing visual/grapheme and render-interleaved
nvim cases retain the same semantics.

The one-character visual cases improve by about 73%, but remain slower than
normal rendering: host layout construction and one full end-line segmentation
remain. Small control deltas (including the +1.8% normal 4K result) are reported,
not attributed to a changed non-visual code path. These runs are not statistical
proof of zero regression or a bound on real terminal responsiveness.

## host cursor marker compatibility — 2026-11

Base `dea044d` vs the runtime in `fix(visual): keep host cursor markers intact when painting` (its parent is the base). Same harness, eleven fixtures, installed 0.78.0 peers, Node v24.15.0 / darwin-arm64. Three serial base/head, head/base, base/head rounds at 100 warmups, 30 batches of 20 renders; median of medians and median of batch p95s, µs/render. The head was measured before committing this evidence; no runtime changes followed measurement.

| fixture | base median | base p95 | head median | head p95 | median change |
| --- | ---: | ---: | ---: | ---: | ---: |
| `insert_80_long` | 246.358 | 259.869 | 248.975 | 260.444 | +1.1% |
| `visual_5_lines` | 11.517 | 14.287 | 14.571 | 17.687 | +26.5% |
| `visual_line_400_words` | 500.331 | 514.567 | 509.267 | 524.981 | +1.8% |
| `normal_80_long` | 253.967 | 289.492 | 248.519 | 258.306 | -2.1% |
| `ex_80_long` | 246.521 | 265.381 | 256.127 | 296.548 | +3.9% |
| `insert_resize_79_80` | 333.810 | 555.138 | 344.148 | 576.788 | +3.1% |
| `visual_unicode_20` | 100.067 | 105.767 | 105.254 | 109.888 | +5.2% |
| `visual_one_4096` | 826.156 | 838.971 | 834.444 | 849.421 | +1.0% |
| `normal_4096` | 312.994 | 328.344 | 314.779 | 334.960 | +0.6% |
| `visual_one_16384` | 3393.433 | 3444.646 | 3392.181 | 3494.185 | -0.0% |
| `normal_16384` | 1284.956 | 1304.748 | 1295.031 | 1323.010 | +0.8% |

This correctness fix costs about 3 µs on five short selected lines: validate APC termination and keep host metadata outside injected SGR. Idle controls remain within run noise (−2.1% to +3.9%); their code paths are unchanged. This is not evidence of an idle optimization or real-terminal latency. Synthetic 1.4 marker fixtures assert the compositor regex still matches at selection edges and wrapping boundaries; the timing harness uses the installed 0.78 host, not the unpacked 1.4 reference package.

Reproduce with the commands below, substituting `dea044d` and this section's fix commit for the archive refs and using the same three-round protocol.

## Pi 1.4 host compatibility — 2026-11-02

Base `f8b20d8`; head: the cursor-marker startup probe plus reset-only theme
fallback. Both use **coding-agent/pi-tui 1.4.0**, Node v24.15.0, darwin-arm64.
`script/render-compare.ts`: three alternating serial rounds, 100 warmups, 30
batches of 20 renders; medians of per-run medians/p95s, µs/render. The startup
probe runs before these warmed samples, not once per frame.

| fixture | base median | base p95 | head median | head p95 | median change |
| --- | ---: | ---: | ---: | ---: | ---: |
| insert_80_long | 344.396 | 355.294 | 344.029 | 354.708 | -0.1% |
| visual_5_lines | 13.671 | 16.475 | 14.042 | 15.963 | +2.7% |
| visual_line_400_words | 708.137 | 727.723 | 709.290 | 723.790 | +0.2% |
| normal_80_long | 344.960 | 354.704 | 345.415 | 356.702 | +0.1% |
| ex_80_long | 340.375 | 351.267 | 346.435 | 352.019 | +1.8% |
| insert_resize_79_80 | 366.644 | 375.487 | 367.383 | 377.017 | +0.2% |
| visual_unicode_20 | 137.096 | 153.219 | 135.650 | 150.946 | -1.1% |
| visual_one_4096 | 1137.577 | 1168.408 | 1160.792 | 1232.146 | +2.0% |
| normal_4096 | 469.344 | 494.233 | 473.319 | 490.485 | +0.8% |
| visual_one_16384 | 4625.963 | 4700.325 | 4634.817 | 4722.588 | +0.2% |
| normal_16384 | 1894.146 | 1939.462 | 1893.229 | 1940.650 | -0.0% |

Small-selection median rose 0.371 µs; the 4K Visual p95 rose 63.738 µs.
Report these positive deltas without claiming statistical non-regression.
No layout/segmentation optimization or idle-frame cache is part of this change.
The compositor and actual terminal transport are not timed.

The standard harness injects a selection colorizer directly. A separate probe
uses the actual startup factory and installed themes to include the new fallback:
`alpha beta gamma`, Escape/0/V, focused, 80 columns, 40 terminal rows, identity
editor theme, actual UI `system`/`dark` theme. Three alternating rounds, 100
warmups, 30 batches of 100 renders; µs/render:

| factory selection theme | base median | base p95 | head median | head p95 |
| --- | ---: | ---: | ---: | ---: |
| system, no terminal hints | 4.563 | 6.941 | 4.638 | 7.518 |
| dark | 4.996 | 5.571 | 4.886 | 5.319 |

System changes from invisible reset-only styling to visible reverse video;
its +0.075 µs median is retained for correctness. Theme recovery remains
per-render. Startup costs, including the first cold probe, are in the dated
[hot-path section](hotpath-benchmark.md#pi-14-host-compatibility-and-startup-probe--2026-11-02).

Reproduce the standard table by archiving only `*.ts` from `f8b20d8` under
`.tmp/compat-base`, then alternate `PIVIM_ENTRY=.tmp/compat-base/index.ts` and
`PIVIM_ENTRY=index.ts` with `PIVIM_WARMUP=100 PIVIM_SAMPLES=30 PIVIM_ITERATIONS=20`
on `node --import tsx/esm script/render-compare.ts`. Both entries resolve the
same installed 1.4.0 peers. For the factory probe use an empty settings-reader
fixture, the existing extension API harness and `getThemeByName` from the
installed coding-agent `dist/modes/interactive/theme/theme.js`; do not initialize
terminal hints or launch a real TUI.

## reproduction

Run from the repository root with its existing development dependencies.
Nested archives let Node resolve the same peers by walking upward; no branch
switch, worktree creation or package installation is needed.

```sh
mkdir -p .tmp/render-base .tmp/render-head
git archive 36476ab '*.ts' | tar -xf - -C .tmp/render-base
git archive 92bd06c '*.ts' | tar -xf - -C .tmp/render-head
export PIVIM_WARMUP=100 PIVIM_SAMPLES=30 PIVIM_ITERATIONS=20
PIVIM_ENTRY=.tmp/render-base/index.ts PIVIM_BUILD=base node --import tsx/esm script/render-compare.ts > .tmp/render-base.json
PIVIM_ENTRY=.tmp/render-head/index.ts PIVIM_BUILD=head node --import tsx/esm script/render-compare.ts > .tmp/render-head.json
```

Repeat three rounds, reversing order in round two, preserving each JSON file.
Compare each fixture's median-of-medians and median-of-p95s. To reproduce the
initial comparison instead, use `10322c0` / `790fea9` with the same counts and
all eleven fixtures. The harness uses only Node builtins and the repo's existing
TypeScript loader. It lives in `script/`, outside the published package.

The [render performance strategy](render-perf-strategy.md) still requires
render-invocation evidence before idle-frame short-circuiting. This benchmark
does not supply that evidence. No label-position or history-specific render
claim is made here.

## display-line motions — 2026-11-04

Base `e9cfe97` vs the runtime in `feat(motion): add gj and gk display-line motions`.
Node v24.15.0, darwin-arm64, coding-agent/pi-tui 1.4.0. Same eleven fixtures
and three serial base/head, head/base, base/head rounds as above: 100 warmups,
30 batches of 20 renders. Medians of per-run medians and batch p95s, µs/render.
Only the latest host layout width is retained on render; row maps are built
on demand by `gj`/`gk`, not added to the ordinary render path.

| fixture | base median | base p95 | head median | head p95 | median change |
| --- | ---: | ---: | ---: | ---: | ---: |
| insert_80_long | 340.512 | 356.865 | 341.658 | 360.462 | +0.3% |
| visual_5_lines | 13.806 | 16.458 | 14.181 | 16.648 | +2.7% |
| visual_line_400_words | 705.938 | 721.290 | 703.075 | 724.092 | -0.4% |
| normal_80_long | 341.981 | 355.269 | 345.375 | 358.256 | +1.0% |
| ex_80_long | 344.412 | 354.790 | 347.298 | 356.748 | +0.8% |
| insert_resize_79_80 | 365.040 | 372.552 | 364.627 | 377.915 | -0.1% |
| visual_unicode_20 | 136.275 | 148.767 | 136.681 | 149.550 | +0.3% |
| visual_one_4096 | 1142.552 | 1239.681 | 1131.983 | 1228.225 | -0.9% |
| normal_4096 | 465.479 | 481.933 | 460.492 | 476.710 | -1.1% |
| visual_one_16384 | 4575.346 | 4666.954 | 4615.788 | 4679.908 | +0.9% |
| normal_16384 | 1876.908 | 1938.488 | 1878.363 | 1931.602 | +0.1% |

The largest relative median increase is 0.375 µs on five selected lines;
16K Visual rises 40.442 µs. These observations are not statistical proof of
non-regression or terminal responsiveness. No render cache or optimization
is introduced; the strategy's optimization evidence bars remain unchanged.

The existing `script/hotpath-compare.ts` also ran three serial alternating
rounds with its default eight samples per fixture, against the same entries:

| input fixture | base median | base p95 | head median | head p95 | median change |
| --- | ---: | ---: | ---: | ---: | ---: |
| noop_key | 0.956 | 1.102 | 0.941 | 1.102 | -1.6% |
| motion_h_4k | 546.780 | 550.281 | 545.338 | 551.396 | -0.3% |
| motion_w_50 | 1.700 | 1.997 | 1.669 | 2.020 | -1.8% |
| insert_type | 11.663 | 11.909 | 11.729 | 12.115 | +0.6% |
| insert_edit | 17.293 | 17.816 | 17.126 | 17.538 | -1.0% |

New `script/perf-bench.ts` fixtures time complete `gj` / `9999gj` commands
on unbroken 4K/16K text at 20/80 text columns. Four batches of 30 operations;
render/setup and `0` reset are outside timing. The feature did not exist at
base, so there is no semantically equivalent pre-feature movement timing.
One post-change run reports median µs/command:

| chars | text width | gj | 9999gj |
| ---: | ---: | ---: | ---: |
| 4096 | 20 | 456.111 | 472.182 |
| 4096 | 80 | 438.181 | 437.957 |
| 16384 | 20 | 1779.731 | 1790.296 |
| 16384 | 80 | 1794.055 | 1772.500 |

Each command rebuilds and validates the host map once, then jumps directly
by row index; count does not multiply map construction. This retains the
host's O(buffer-size) layout cost (about 1.8 ms for 16K here), without a new
layout cache or invalidation protocol. `npm run scoreboard -- --write`
re-measures these fixtures. Reproduce the comparisons with the commands
above using `e9cfe97` and this feature commit as archive refs; run the motion
fixtures with `node --import tsx/esm script/perf-bench.ts --json`.

## control-key motions — 2026-11-04

Base `500929e` (0.15.1), head: `6344ac5` plus the runtime in
`feat(motion): add opt-in vim scroll keys`. The alias commit is preserved;
these measurements include both features. Node v24.15.0, darwin-arm64,
coding-agent/pi-tui 1.4.0. Three serial rounds, base/head/enabled,
enabled/head/base, base/head/enabled, with no concurrent gates.
`head` uses the then-default disabled scrolling; `enabled` opts in once
at construction. This historical configuration was removed on 2026-11-09. No render optimization, cache or new private seam is added.

The existing render harness runs all eleven fixtures at 100 warmups,
30 batches of 20 renders. Values are medians of per-run medians and batch
p95s, in µs/render; not single-frame latency tails.

| fixture | base median | base p95 | head median | head p95 | enabled median | enabled p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| insert_80_long | 355.271 | 367.610 | 351.169 | 369.392 | 347.056 | 372.377 |
| visual_5_lines | 14.102 | 16.594 | 14.337 | 16.681 | 14.177 | 16.879 |
| visual_line_400_words | 722.546 | 733.569 | 712.662 | 731.352 | 712.677 | 730.444 |
| normal_80_long | 350.767 | 370.873 | 350.273 | 361.496 | 352.750 | 362.762 |
| ex_80_long | 353.127 | 362.846 | 348.700 | 362.217 | 346.960 | 362.152 |
| insert_resize_79_80 | 372.777 | 391.031 | 367.198 | 378.023 | 369.540 | 385.694 |
| visual_unicode_20 | 139.521 | 153.194 | 137.754 | 153.560 | 136.604 | 148.696 |
| visual_one_4096 | 1176.642 | 1259.956 | 1160.108 | 1247.321 | 1157.810 | 1254.448 |
| normal_4096 | 475.850 | 494.727 | 478.915 | 502.950 | 473.210 | 489.188 |
| visual_one_16384 | 4730.167 | 4816.573 | 4709.931 | 4764.138 | 4699.825 | 4787.467 |
| normal_16384 | 1948.952 | 2014.010 | 1933.417 | 1994.877 | 1926.771 | 1959.133 |

The existing input harness uses eight samples per fixture in each round,
aggregated the same way, in µs/operation:

| fixture | base median | base p95 | head median | head p95 | enabled median | enabled p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| noop_key | 2.510 | 2.623 | 2.859 | 3.024 | 3.877 | 4.070 |
| motion_h_4k | 556.345 | 559.452 | 558.008 | 564.195 | 558.077 | 559.517 |
| motion_w_50 | 3.296 | 4.021 | 3.673 | 4.012 | 4.833 | 5.012 |
| insert_type | 11.972 | 12.363 | 11.873 | 12.267 | 11.941 | 12.078 |
| insert_edit | 19.076 | 19.790 | 19.830 | 20.584 | 20.640 | 21.232 |

The no-op median rises 0.349 µs with defaults and 1.367 µs with scrolling;
short-word motion rises 0.377 / 1.537 µs. Retain this input-decoding cost for
the requested ownership semantics rather than add a second key decoder.
The default 4K render p95 rises 8.223 µs; report rather than attribute these
small control deltas. These runs do not prove zero regression, bound memory
use, or measure terminal transport/compositor latency.

A post-change scroll probe uses the same 40-row terminal (12 text rows),
unbroken ASCII, 20/80 text columns, and whole commands. One 30-command warmup
batch precedes four timed batches of 30; render and `0` reset are outside
timing. Each destination is asserted. Median µs/command:

| chars | width | C-d | 9999C-d | C-f | 9999C-f |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 4096 | 20 | 493.853 | 493.191 | 475.489 | 486.838 |
| 4096 | 80 | 474.103 | 472.946 | 476.106 | 466.518 |
| 16384 | 20 | 2034.174 | 1952.818 | 1912.479 | 1947.931 |
| 16384 | 80 | 1868.751 | 1891.064 | 1880.814 | 1888.668 |

There is no equivalent pre-feature scroll command. Like `gj`/`gk`, the new
motions build and validate one map, then jump by row index; a large count
never loops over intermediate movements. The O(buffer-size) host layout cost
remains (about 2 ms at 16K here). No idle short-circuit is justified.

Reproduce the historical before/after tables with the archive commands above,
using `500929e` as base and the opt-in feature commit as head. The historical
`enabled` variant used a scratch subclass to call that revision's scroll-enabling
setter after construction. That setter no longer exists: current builds always
scroll, and the default-on evidence below supersedes this configuration.

Use `script/render-compare.ts` with the counts above and
`script/hotpath-compare.ts` with its defaults; alternate the three variants
in the stated order. For scroll timing, use the existing harness stubs,
set the buffer to `"x".repeat(size)`, enable scrolling, enter Normal, render
at `width + 1`, reset with `0` before each timed command, and assert the
cursor column is `min(distance, ceil(size / width) - 1) * width`.
Half/full-page distances are 6/10; counted distances are 9999/99990.

## default Normal control keys — 2026-11-09

Base `379133f`; head: the runtime in `feat(motion): make vim scroll keys the default`.
Node v24.15.0, darwin-arm64, coding-agent/pi-tui 1.4.0, unchanged dependencies.
Three serial alternating base/head, head/base, base/head rounds with no concurrent
gates. Each build runs the existing input harness, then the render harness.
The base uses its released-branch defaults (scrolling disabled); head always
classifies scroll keys and measures rendered text height. No cache or motion
algorithm optimization is included.

The same five-operation input set, eight samples per run, median of the three
per-run medians/p95s in µs/op:

| fixture | base median | base p95 | head median | head p95 | median change |
| --- | ---: | ---: | ---: | ---: | ---: |
| noop_key | 2.854 | 3.034 | 3.455 | 3.618 | +21.0% |
| motion_h_4k | 556.637 | 562.707 | 562.131 | 567.421 | +1.0% |
| motion_w_50 | 3.623 | 3.959 | 4.384 | 4.598 | +21.0% |
| insert_type | 11.786 | 12.186 | 12.240 | 12.458 | +3.9% |
| insert_edit | 19.866 | 20.404 | 20.757 | 21.188 | +4.5% |

The same eleven render fixtures, 100 warmups and 30 batches of 20 renders per
run, aggregated identically in µs/render (batch p95, not frame latency tails):

| fixture | base median | base p95 | head median | head p95 | median change |
| --- | ---: | ---: | ---: | ---: | ---: |
| insert_80_long | 352.654 | 370.769 | 354.298 | 375.142 | +0.5% |
| visual_5_lines | 14.067 | 16.321 | 14.194 | 17.667 | +0.9% |
| visual_line_400_words | 727.358 | 740.454 | 724.338 | 744.302 | -0.4% |
| normal_80_long | 353.733 | 366.250 | 357.383 | 373.229 | +1.0% |
| ex_80_long | 353.006 | 370.671 | 355.529 | 369.383 | +0.7% |
| insert_resize_79_80 | 381.431 | 412.256 | 375.227 | 396.717 | -1.6% |
| visual_unicode_20 | 139.485 | 159.244 | 137.223 | 155.088 | -1.6% |
| visual_one_4096 | 1189.935 | 1310.808 | 1182.852 | 1254.827 | -0.6% |
| normal_4096 | 476.348 | 496.685 | 483.619 | 506.933 | +1.5% |
| visual_one_16384 | 4765.419 | 4887.052 | 4776.796 | 4934.998 | +0.2% |
| normal_16384 | 1951.819 | 2004.408 | 1940.590 | 2012.338 | -0.6% |

The default path now pays the existing four-key decoder cost: no-op and short
word medians rise 0.601 / 0.761 µs. Accept that measured cost for the requested
Normal ownership policy instead of introducing a second decoder or speculative
cache. The 4K motion median rises 5.494 µs; render medians range from -1.6% to
+1.5%. Insert controls remain host-owned, but these samples do not establish zero
Insert overhead. No terminal transport, wrapper/fullscreen, idle frequency or
memory claim follows from these measurements; no render optimization is justified.

Reproduce within a checkout with installed peers, without another worktree:

```sh
mkdir -p .tmp/ctrlfix-base
git archive 379133f '*.ts' | tar -x -C .tmp/ctrlfix-base
PIVIM_ENTRY=.tmp/ctrlfix-base/index.ts node --import tsx/esm script/hotpath-compare.ts
PIVIM_ENTRY=.tmp/ctrlfix-base/index.ts PIVIM_WARMUP=100 PIVIM_SAMPLES=30 PIVIM_ITERATIONS=20 node --import tsx/esm script/render-compare.ts
node --import tsx/esm script/hotpath-compare.ts
PIVIM_WARMUP=100 PIVIM_SAMPLES=30 PIVIM_ITERATIONS=20 node --import tsx/esm script/render-compare.ts
```

Repeat in head/base, then base/head order; aggregate the three run medians/p95s.

## two more mode-label corners

Base `3011576` vs the runtime adding `bottom-left` and `top-right`. Both use
Node v24.22.3, darwin-arm64, and coding-agent/pi-tui 1.4.0. The same eleven
fixtures ran in three serial rounds (base/head, head/base, base/head for each
existing position, followed by the two new positions). Each run used 100
warmups and 30 batches of 20 renders. Cells are medians of the per-run medians
and batch p95s, in µs/render. The new placements have no base measurements.

| fixture | bottom-right base | bottom-right head | top-left base | top-left head | bottom-left head | top-right head |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `insert_80_long` | 234.971 / 249.465 | 233.808 / 249.758 | 224.440 / 233.025 | 224.615 / 236.871 | 223.212 / 233.740 | 228.429 / 239.390 |
| `visual_5_lines` | 9.369 / 11.121 | 9.427 / 10.681 | 8.758 / 10.035 | 8.756 / 10.340 | 9.002 / 10.283 | 9.040 / 10.600 |
| `visual_line_400_words` | 473.550 / 482.352 | 482.750 / 490.533 | 458.748 / 473.644 | 454.008 / 466.475 | 452.213 / 466.285 | 458.208 / 477.183 |
| `normal_80_long` | 229.552 / 239.700 | 235.923 / 296.744 | 222.302 / 229.027 | 221.006 / 227.867 | 219.160 / 227.542 | 224.608 / 232.550 |
| `ex_80_long` | 232.117 / 237.206 | 236.271 / 242.040 | 221.162 / 225.900 | 221.142 / 232.946 | 218.313 / 227.485 | 224.602 / 233.358 |
| `insert_resize_79_80` | 242.206 / 248.085 | 246.348 / 258.373 | 248.492 / 256.454 | 248.090 / 255.875 | 238.744 / 247.002 | 250.400 / 263.000 |
| `visual_unicode_20` | 88.190 / 102.473 | 87.794 / 102.177 | 85.883 / 98.967 | 86.019 / 98.633 | 84.752 / 95.198 | 86.704 / 99.017 |
| `visual_one_4096` | 774.227 / 793.606 | 785.508 / 816.308 | 886.415 / 901.831 | 881.112 / 907.190 | 740.156 / 758.235 | 880.025 / 901.746 |
| `normal_4096` | 314.644 / 323.433 | 320.277 / 328.865 | 372.512 / 376.979 | 372.848 / 378.121 | 299.300 / 307.396 | 370.517 / 391.256 |
| `visual_one_16384` | 3153.456 / 3227.946 | 3174.183 / 3226.996 | 3556.971 / 3616.560 | 3562.233 / 3632.012 | 3041.233 / 3175.675 | 3574.046 / 3664.952 |
| `normal_16384` | 1281.298 / 1314.583 | 1278.958 / 1307.108 | 1479.919 / 1516.860 | 1476.358 / 1517.002 | 1216.510 / 1238.408 | 1490.508 / 1530.171 |

Median changes were −0.5% to +2.8% for bottom-right and −1.0% to +0.2% for
top-left. The bottom-right `normal_80_long` batch p95 rose 23.8%; head's three
run p95s ranged from 242.721 to 317.448 µs. These measurements do not establish
zero overhead or measure terminal latency. The new bottom-left path reuses the
visible-row calculation; it does not add a host layout pass.

Use the archive method above with the current `script/render-compare.ts` and
`PIVIM_LABEL_POSITION` set explicitly for each placement. Set `PIVIM_WARMUP`,
`PIVIM_SAMPLES`, and `PIVIM_ITERATIONS` to 100, 30, and 20 respectively.

### Bottom-right border option

Base is the four-position runtime measured above; head adds the separate
`bottom-right-border` setting. Same host, Node, fixtures, and batch protocol.
Each round compares the legacy `bottom-right` path before and after, then
measures `bottom-right-border` on head. Values are median / batch p95 in µs.

| fixture | bottom-right base | bottom-right head | bottom-right-border head |
| --- | ---: | ---: | ---: |
| `insert_80_long` | 234.269 / 251.721 | 229.406 / 238.673 | 219.165 / 225.542 |
| `visual_5_lines` | 9.029 / 10.521 | 9.287 / 10.440 | 8.696 / 10.319 |
| `visual_line_400_words` | 471.352 / 488.125 | 471.110 / 491.021 | 448.877 / 455.415 |
| `normal_80_long` | 230.306 / 240.210 | 227.910 / 234.594 | 217.842 / 224.069 |
| `ex_80_long` | 229.115 / 233.644 | 230.092 / 238.708 | 218.621 / 225.765 |
| `insert_resize_79_80` | 239.963 / 246.733 | 240.567 / 269.113 | 232.583 / 237.456 |
| `visual_unicode_20` | 87.525 / 97.613 | 86.944 / 96.623 | 84.702 / 95.471 |
| `visual_one_4096` | 758.238 / 777.081 | 762.219 / 788.037 | 736.312 / 746.704 |
| `normal_4096` | 309.310 / 315.419 | 308.017 / 314.827 | 295.875 / 304.435 |
| `visual_one_16384` | 3072.471 / 3140.304 | 3096.490 / 3138.521 | 2993.867 / 3045.275 |
| `normal_16384` | 1244.846 / 1288.169 | 1246.019 / 1274.446 | 1191.362 / 1227.346 |

The legacy-path medians changed by −2.1% to +2.9%; the resize batch p95 rose
9.1%. The new setting shares the existing bottom-border row calculation and
cached label layout. The timing fixtures do not open autocomplete; focused
render tests and live Pi QA cover placement with suggestions visible.
