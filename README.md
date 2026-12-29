<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/banner/roadmap-banner-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/banner/roadmap-banner-light.png">
  <img alt="roadMAP: A calm production board for titles, phases and the people on them." src="docs/banner/roadmap-banner-light.png" width="100%">
</picture>

# Great Road Mapper

Runs. A production roadmap board for planning titles through phases, gates, Gantt timelines, quarters, and team roles. Exported as-is in its current working condition.

A Pocket ROM by Big Box (SKU `bb.grm`), shared as part of [me & grok](https://github.com/meandgrok), the ALICE_BOX Pocket ROMs collection.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/roadmap-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/roadmap-light.png">
  <img alt="roadMAP showing a Gantt timeline for four titles on The Little Lighthouse production board." src="docs/screenshots/roadmap-light.png" width="100%">
</picture>

## What it is

Great Road Mapper is a local production board that runs in your browser. Each title carries a spine of phases and gates, and the schedule is worked backward from the ship date: set a release date and the phases before it are filled in from week offsets. Individual phases can be locked so holiday or rollout tweaks survive a recompute.

The board shows titles as a pipeline of lanes (Design, Static Art, FX, Dev, QA and localization, Marketing / Sheets, Rollout, Exclusivity, and the run-up to release), as a Gantt timeline, and by quarter. A bin is one board, so two slates can run side by side while the spine and product models stay shared.

Product types describe how a title is built. Full titles follow the complete spine, variations such as a math clone use the same bins with different week numbers, and a rebrand is a thin pipeline that ends at its own Variant Release. A rebrand can be made from an original title and stays linked to it as a twin.

People can be added to a roster and assigned to titles by role and phase. Every phase edit can carry a short reason, and changed dates are marked so the history of a schedule stays visible.

A new copy starts from a clean blank board: no titles, no roster, no product lines, and no imported sheets. You add your own boards, product types, lines, and roles in the app.

## How to run standalone

Great Road Mapper needs Python 3.10 or newer and has no other dependencies.

From the repository root:

**Windows**

```bat
python prod\grm_sys\server.py
```

**macOS / Linux**

```sh
python3 prod/grm_sys/server.py
```

Then open `http://127.0.0.1:43184/` in your browser. The server listens on this computer only (`127.0.0.1`).

- `GRM_PORT` sets a different port.
- `GRM_HOST` sets a different listen address.
- `GRM_STORE` sets the folder where the board is saved. By default the board is saved as `roadmaps.json` in the ROM's local data folder, which is created on first start and is not part of the repository.

## Running on a shared Surface

Great Road Mapper also runs as one of several Pocket ROMs on a shared Surface through the Pocket ROM launcher. In that setup `run.bat` starts it inside the deck host window; `run.bat` expects `ROM_DECK` to be present in the surrounding Pocket ROMs folder layout, so on its own it will report that the deck host is missing. For a standalone copy, use the commands above.

## Tests

From `prod/grm_sys/`:

```sh
python test_blank_store.py
```

The tests use a scratch store and check that a new board starts blank and that the shipped files contain no studio-specific names.

## Current condition

Runs. Exported as-is in its current condition.

This export leaves out local runtime data (saved boards, logs, caches, and backups), so a fresh copy starts clean.

## Credits

Made by Big Box.

Repository: [meandgrok/great-road-mapper-tool](https://github.com/meandgrok/great-road-mapper-tool)
