"""Scratch-store tests for bb.grm blank starter and empty-config persistence."""
from __future__ import annotations

import json
import os
import shutil
import sys
import tempfile
import time
import unittest
from pathlib import Path

# Point the store at a scratch folder before importing server.
SCRATCH = Path(tempfile.mkdtemp(prefix="grm-scratch-blank-"))
os.environ["GRM_STORE"] = str(SCRATCH)

SYS = Path(__file__).resolve().parent
if str(SYS) not in sys.path:
    sys.path.insert(0, str(SYS))

import server  # noqa: E402
from spine import default_product_types, ensure_product_type_models  # noqa: E402


# Studio-specific names that must never be baked into the shipped ROM.
# Built from pieces so this test file itself stays free of those names.
_STUDIO_WORDS = (
    "bet" + "soft",
    "b" + "sg",
    "n" + "g",
    "nu" + "cleus",
)
STUDIO_MARKERS = (
    "Game Design",
    "FX / Animation",
    "PRIMARY",
    "REBRAND",
    "math_clone",
)


def _markers_in(data: dict) -> list[str]:
    blob = json.dumps(data, ensure_ascii=False)
    return [m for m in STUDIO_MARKERS if m in blob]


def _studio_hits(text: str) -> list[str]:
    """Case-insensitive hits for studio names; short codes only match whole words."""
    import re

    low = text.lower()
    hits = []
    for w in _STUDIO_WORDS:
        if len(w) <= 3:
            if re.search(r"(?<![a-z0-9])" + re.escape(w) + r"(?![a-z0-9])", low):
                hits.append(w)
        elif w in low:
            hits.append(w)
    return hits


SHIPPED_SUFFIXES = {".py", ".js", ".css", ".html", ".md", ".yaml", ".yml", ".json", ".bat", ".manifest", ".txt"}


class BlankStarterTests(unittest.TestCase):
    def setUp(self) -> None:
        os.environ["GRM_STORE"] = str(SCRATCH)
        SCRATCH.mkdir(parents=True, exist_ok=True)
        for p in SCRATCH.glob("*"):
            if p.is_file():
                p.unlink()

    def test_blank_yaml_parses_to_empty_collections(self) -> None:
        loaded = server.load_starter_yaml(server.STARTER_FILE)
        self.assertEqual(loaded.get("templates"), {})
        self.assertEqual(loaded.get("product_types"), [])
        self.assertEqual(loaded.get("product_lines"), [])
        self.assertEqual(loaded.get("roles"), [])
        self.assertTrue(loaded.get("product_types_ws_portion_v1") is True)
        self.assertFalse(_markers_in(loaded))

    def test_empty_store_is_blank_not_studio_seeded(self) -> None:
        data = server.empty_store()
        self.assertEqual(data["templates"], {})
        self.assertEqual(data["product_types"], [])
        self.assertEqual(data["product_lines"], [])
        self.assertEqual(data["roles"], [])
        self.assertEqual(data["people"], [])
        self.assertEqual(data["bins"], [])
        self.assertEqual(data["titles"], [])
        self.assertFalse(_markers_in(data))
        for flag in server.STARTER_FLAGS:
            self.assertTrue(data.get(flag) is True, flag)

    def test_new_file_seeds_blank_only(self) -> None:
        data = server.load_store()
        self.assertTrue((SCRATCH / "roadmaps.json").is_file())
        self.assertEqual(data["product_types"], [])
        self.assertEqual(data["templates"], {})
        self.assertEqual(data["product_lines"], [])
        self.assertEqual(data["roles"], [])
        self.assertFalse(_markers_in(data))
        on_disk = json.loads((SCRATCH / "roadmaps.json").read_text(encoding="utf-8"))
        self.assertFalse(_markers_in(on_disk))

    def test_empty_lists_survive_load_new_bin_and_reload(self) -> None:
        starter = server.empty_store()
        starter["bins"] = [{"id": "bin-keep", "name": "Keep"}]
        starter["templates"] = {}
        starter["product_types"] = []
        starter["product_lines"] = []
        starter["roles"] = []
        server.save_store(starter)

        data = server.load_store()
        self.assertEqual(data["product_types"], [])
        self.assertEqual(data["templates"], {})
        self.assertEqual(data["product_lines"], [])
        self.assertEqual(data["roles"], [])

        # Simulate New bin (same as POST /api/bins)
        bins = data.setdefault("bins", [])
        bins.append({"id": "bin-scratch", "name": "Scratch Bin"})
        server.save_store(data)

        again = server.load_store()
        self.assertEqual(again["product_types"], [])
        self.assertEqual(again["templates"], {})
        self.assertEqual(again["product_lines"], [])
        self.assertEqual(again["roles"], [])
        self.assertFalse(_markers_in(again))
        names = {b["name"] for b in again["bins"]}
        self.assertEqual(names, {"Keep", "Scratch Bin"})

    def test_deleting_last_product_type_stays_gone(self) -> None:
        starter = server.empty_store()
        starter["bins"] = [{"id": "bin-a", "name": "Board"}]
        starter["product_types"] = [
            {"id": "primary", "label": "PRIMARY", "model": "template", "kind": "title"},
            {"id": "rebrand", "label": "REBRAND", "model": "template", "kind": "rebrand"},
        ]
        server.save_store(starter)
        data = server.load_store()
        self.assertEqual(len(data["product_types"]), 2)
        data["product_types"] = []
        server.save_store(data)
        # reload (the same path the Config UI hits after Delete)
        again = server.load_store()
        self.assertEqual(again["product_types"], [])
        self.assertFalse(any((p.get("id") == "primary") for p in again["product_types"]))

    def test_existing_custom_config_is_not_rewritten(self) -> None:
        starter = server.empty_store()
        starter["bins"] = [{"id": "bin-a", "name": "Board"}]
        starter["product_types"] = [
            {"id": "custom", "label": "CUSTOM", "model": "template", "kind": "title", "struts": []}
        ]
        starter["product_lines"] = [{"id": "line-x", "name": "X", "hue": "amber"}]
        starter["roles"] = ["Editor"]
        starter["templates"] = {"only_mine": [{"name": "Kickoff"}]}
        server.save_store(starter)
        before = json.loads((SCRATCH / "roadmaps.json").read_text(encoding="utf-8"))
        data = server.load_store()
        self.assertEqual([p["id"] for p in data["product_types"]], ["custom"])
        self.assertEqual(data["product_lines"], [{"id": "line-x", "name": "X", "hue": "amber"}])
        self.assertEqual(data["roles"], ["Editor"])
        self.assertEqual(list(data["templates"].keys()), ["only_mine"])
        # no re-injection of built-in template keys
        self.assertNotIn("medium", data["templates"])
        after = json.loads((SCRATCH / "roadmaps.json").read_text(encoding="utf-8"))
        # load_store may normalize models; ids and user lists must remain
        self.assertEqual(after["roles"], before["roles"])
        self.assertEqual(after["product_lines"], before["product_lines"])
        self.assertEqual(after["templates"], before["templates"])

    def test_ensure_product_type_models_leaves_empty_list_empty(self) -> None:
        self.assertEqual(ensure_product_type_models([]), [])
        # built-in defaults still exist for spine math, but are not auto-applied
        self.assertTrue(any(p.get("id") == "rebrand" for p in default_product_types()))


class ShippedFilesTests(unittest.TestCase):
    def test_shipped_rom_files_have_no_studio_names(self) -> None:
        rom = SYS.parents[1]
        checked = 0
        problems: list[str] = []
        for path in sorted(rom.rglob("*")):
            if not path.is_file():
                continue
            rel = path.relative_to(rom)
            parts = {part.lower() for part in rel.parts}
            if parts & {"store", "__pycache__", ".git"}:
                continue
            if _studio_hits(rel.as_posix()):
                problems.append(f"name: {rel.as_posix()}")
            if path.suffix.lower() not in SHIPPED_SUFFIXES and path.name != "rom.manifest":
                continue
            checked += 1
            hits = _studio_hits(path.read_text(encoding="utf-8", errors="replace"))
            if hits:
                problems.append(f"{rel.as_posix()}: {hits}")
        self.assertGreater(checked, 5)
        self.assertEqual(problems, [])

    def test_blank_starter_file_has_no_studio_names(self) -> None:
        text = Path(server.STARTER_FILE).read_text(encoding="utf-8")
        self.assertEqual(_studio_hits(text), [])

    def test_variant_release_replaces_studio_release_label(self) -> None:
        import schedule
        import spine

        self.assertIn("Variant Release", schedule.STANDARD_SPINE[-1])
        self.assertIn("\u2192 Variant Release", schedule.PIPELINE_BUCKETS)
        self.assertEqual(spine._release_label({"kind": "rebrand"}), "Variant Release")
        rebrand = [p for p in spine.default_product_types() if p.get("id") == "rebrand"]
        self.assertTrue(rebrand)
        self.assertEqual(rebrand[0].get("release_label"), "Variant Release")


def cleanup_scratch() -> None:
    shutil.rmtree(SCRATCH, ignore_errors=True)


if __name__ == "__main__":
    try:
        suite = unittest.defaultTestLoader.loadTestsFromModule(sys.modules[__name__])
        result = unittest.TextTestRunner(verbosity=2).run(suite)
        ok = result.wasSuccessful()
    finally:
        cleanup_scratch()
        time.sleep(0.05)
        shutil.rmtree(SCRATCH, ignore_errors=True)
    sys.exit(0 if ok else 1)
