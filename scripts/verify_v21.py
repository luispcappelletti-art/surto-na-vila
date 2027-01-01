import os
import sys
import math
from playwright.sync_api import sync_playwright

DIST_URL = "file:///home/antigravity/surto-na-vila/dist/index.html"
OUT_DIR = "/home/antigravity/surto-na-vila/screenshots_v21"
os.makedirs(OUT_DIR, exist_ok=True)

def step_frames(page, count=6):
    page.evaluate(f"""() => new Promise(resolve => {{
        window.__SET_PAUSED__(false);
        let n = 0;
        function tick() {{
            if (++n >= {count}) {{
                window.__SET_PAUSED__(true);
                resolve();
            }} else {{
                requestAnimationFrame(tick);
            }}
        }}
        requestAnimationFrame(tick);
    }})""")

def snap(page, filename):
    page.evaluate("() => window.__SET_PAUSED__(true)")
    page.wait_for_timeout(120)
    page.screenshot(path=os.path.join(OUT_DIR, filename), timeout=90000, animations="disabled")
    print(f"Saved {filename}", flush=True)

def check_stuck(label, snap_a, snap_b, min_moved_ratio=0.5):
    # Track zombies and civilians/guards/healers that stayed alive between snapshots
    a_h = {h["id"]: h for h in snap_a["humans"]}
    moved_h = 0
    total_h = 0
    for h in snap_b["humans"]:
        if h["id"] in a_h:
            total_h += 1
            d = math.hypot(h["x"] - a_h[h["id"]]["x"], h["z"] - a_h[h["id"]]["z"])
            if d > 0.12:
                moved_h += 1

    ratio_h = (moved_h / total_h) if total_h else 1.0
    print(f"  [Anti-Stuck {label}] Humans moved: {moved_h}/{total_h} ({ratio_h*100:.0f}%), Zombies count: {len(snap_a['zombies'])} -> {len(snap_b['zombies'])}", flush=True)
    # Check no NaN / out-of-bounds
    for ent in snap_b["humans"] + snap_b["zombies"]:
        assert not math.isnan(ent["x"]) and not math.isnan(ent["z"]), f"NaN pos in {label}: {ent}"
        assert abs(ent["x"]) <= 16 and abs(ent["z"]) <= 15, f"Out of bounds in {label}: {ent}"
    return ratio_h >= min_moved_ratio

def main():
    console_errors = []
    console_warns = []
    page_errors = []

    with sync_playwright() as p:
        browser = p.chromium.launch(
            args=[
                "--use-gl=angle",
                "--use-angle=swiftshader",
                "--enable-webgl",
                "--enable-unsafe-swiftshader",
                "--ignore-gpu-blocklist",
                "--disable-dev-shm-usage",
            ]
        )
        page = browser.new_page(viewport={"width": 412, "height": 915}, device_scale_factor=1)
        page.on("console", lambda msg: (
            console_errors.append(msg.text) if msg.type == "error"
            else console_warns.append(msg.text) if msg.type == "warning"
            else None
        ))
        page.on("pageerror", lambda err: page_errors.append(str(err)))

        print("Loading v2.1 game...", flush=True)
        page.goto(DIST_URL, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_function("() => !!window.__GAME_DEBUG__", timeout=25000)
        step_frames(page, 3)

        # 1. Config Modal UI check in Portrait (412x915)
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(0)")
        step_frames(page, 3)
        page.evaluate("() => window.__GAME_DEBUG__.openConfig()")
        page.wait_for_timeout(150)
        snap(page, "01_config_modal.png")
        page.evaluate("() => window.__GAME_DEBUG__.closeConfig()")

        # Apply custom config via debug helper and assert exact state
        page.evaluate("""() => window.__GAME_DEBUG__.setLevelConfig(0, {
            walker: 3, sprinter: 2, brute: 1,
            guards: 2, healers: 2, civilians: 20, timeLimit: 60
        })""")
        st_cfg = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        print("Test 1 Configured Level 1 state:", st_cfg, flush=True)
        assert st_cfg["totalHumans"] == 24, f"Expected 24 totalHumans, got {st_cfg['totalHumans']}"
        assert st_cfg["guardCount"] == 2, f"Expected 2 guards, got {st_cfg['guardCount']}"
        assert st_cfg["healerCount"] == 2, f"Expected 2 healers, got {st_cfg['healerCount']}"
        assert st_cfg["remaining"] == {"walker": 3, "sprinter": 2, "brute": 1}, f"Bad remaining: {st_cfg['remaining']}"
        assert int(round(st_cfg["timeLeft"])) == 60, f"Bad timeLeft: {st_cfg['timeLeft']}"

        # 2. Healer Macro Close-Up (find live healer position dynamically!)
        step_frames(page, 3)
        snap_entities = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        healer = next(h for h in snap_entities["humans"] if h["role"] == "healer")
        print("Focusing Healer macro at:", healer, flush=True)
        page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{healer['x']}, 0.65, {healer['z']}], angle: 0.45, pitch: 0.36, distance: 5.8 }})")
        snap(page, "02_healer_macro.png")

        # 3. Healer Combat & Cure Beam Test (spawn zombies near healer + guards)
        page.evaluate(f"() => window.__GAME_DEBUG__.placeZombie('walker', {healer['x'] + 2.6}, {healer['z'] + 0.5})")
        page.evaluate(f"() => window.__GAME_DEBUG__.placeZombie('brute', {healer['x'] - 3.2}, {healer['z'] + 1.0})")
        page.evaluate("() => window.__GAME_DEBUG__.placeZombie('sprinter', -6.2, -0.8)")
        page.evaluate("() => window.__GAME_DEBUG__.startOutbreak()")
        s1_a = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        step_frames(page, 18)
        s1_b = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        st_l1 = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        print("Test 2 Level 1 combat state:", st_l1, flush=True)
        check_stuck("Level1", s1_a, s1_b, min_moved_ratio=0.45)
        page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{healer['x']}, 0.5, {healer['z']}], angle: 0.40, pitch: 0.52, distance: 12.5 }})")
        # Assert top-HUD buttons and labels fit cleanly at 412px during outbreak
        hud_412 = page.evaluate("""() => {
            const btn = document.getElementById('btn-menu').getBoundingClientRect();
            const inf = document.getElementById('hud-infected-text').getBoundingClientRect();
            const tag = document.getElementById('hud-phase-tag').getBoundingClientRect();
            const pill = document.querySelector('.hud-pill').getBoundingClientRect();
            const acts = document.querySelector('.hud-actions').getBoundingClientRect();
            return {
                vw: window.innerWidth,
                menuRight: Math.round(btn.right),
                infHeight: Math.round(inf.height),
                infRight: Math.round(inf.right),
                tagHeight: Math.round(tag.height),
                pillRight: Math.round(pill.right),
                actsLeft: Math.round(acts.left),
            };
        }""")
        print("HUD fit (412x915):", hud_412, flush=True)
        assert hud_412["menuRight"] <= hud_412["vw"] - 4, f"Menu button clips at 412px: {hud_412}"
        assert hud_412["pillRight"] <= hud_412["actsLeft"] + 1, f"HUD pill overlaps actions at 412px: {hud_412}"
        assert hud_412["infHeight"] <= 22 and hud_412["tagHeight"] <= 22, f"HUD progress label wrapped at 412px: {hud_412}"
        snap(page, "03_healer_combat.png")

        # Also verify narrow phone width (360x800) during outbreak
        page.set_viewport_size({"width": 360, "height": 800})
        page.wait_for_timeout(120)
        hud_360 = page.evaluate("""() => {
            const btn = document.getElementById('btn-menu').getBoundingClientRect();
            const inf = document.getElementById('hud-infected-text').getBoundingClientRect();
            const tag = document.getElementById('hud-phase-tag').getBoundingClientRect();
            const pill = document.querySelector('.hud-pill').getBoundingClientRect();
            const acts = document.querySelector('.hud-actions').getBoundingClientRect();
            return {
                vw: window.innerWidth,
                menuRight: Math.round(btn.right),
                infHeight: Math.round(inf.height),
                tagHeight: Math.round(tag.height),
                pillRight: Math.round(pill.right),
                actsLeft: Math.round(acts.left),
            };
        }""")
        print("HUD fit (360x800):", hud_360, flush=True)
        assert hud_360["menuRight"] <= hud_360["vw"] - 4, f"Menu button clips at 360px: {hud_360}"
        assert hud_360["pillRight"] <= hud_360["actsLeft"] + 1, f"HUD pill overlaps actions at 360px: {hud_360}"
        assert hud_360["infHeight"] <= 22 and hud_360["tagHeight"] <= 22, f"HUD progress label wrapped at 360px: {hud_360}"
        page.set_viewport_size({"width": 412, "height": 915})
        page.wait_for_timeout(100)

        # 4. Level 2 Stress Test (fountain route + guards + healers + wet rain)
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(1)")
        page.evaluate("() => { window.__GAME_DEBUG__.placeZombie('brute', -2.6, 4.2); window.__GAME_DEBUG__.placeZombie('sprinter', 4.6, -6.2); window.__GAME_DEBUG__.placeZombie('walker', -6.4, -8.4); window.__GAME_DEBUG__.startOutbreak(); }")
        s2_a = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        step_frames(page, 22)
        s2_b = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        st_l2 = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        print("Test 3 Level 2 state:", st_l2, flush=True)
        check_stuck("Level2", s2_a, s2_b, min_moved_ratio=0.45)
        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [0, 0, 0], angle: 0.56, pitch: 0.70, distance: 45 })")
        snap(page, "04_level2_guards_healers.png")

        # 5. Level 3 Bridge Crossing & Anti-Stuck Stress Test
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(2)")
        page.evaluate("() => { window.__GAME_DEBUG__.placeZombie('brute', -5.4, -3.2); window.__GAME_DEBUG__.placeZombie('sprinter', -4.8, 5.6); window.__GAME_DEBUG__.placeZombie('walker', -6.4, 1.2); window.__GAME_DEBUG__.startOutbreak(); }")
        s3_a = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        step_frames(page, 26)
        s3_b = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        st_l3 = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        max_zx = max((z["x"] for z in s3_b["zombies"]), default=-99)
        print(f"Test 4 Level 3 state: {st_l3} | Max zombie X (bridge crossing toward east): {max_zx}", flush=True)
        check_stuck("Level3", s3_a, s3_b, min_moved_ratio=0.45)
        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [0.8, 1.0, -0.5], angle: 0.40, pitch: 0.62, distance: 47 })")
        snap(page, "05_level3_bridge_crossing.png")

        # 6. Dedicated Healer Cure Verification (end-to-end cureZombie check)
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(0)")
        page.evaluate("""() => window.__GAME_DEBUG__.setLevelConfig(0, {
            walker: 1, sprinter: 0, brute: 0,
            guards: 0, healers: 3, civilians: 14, timeLimit: 45
        })""")
        step_frames(page, 2)
        cure_snap = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        healers = [h for h in cure_snap["humans"] if h["role"] == "healer"]
        # Pick healer closest to another healer so two beams hit quickly
        target_h = healers[0]
        placed = False
        for ox, oz in [(3.0, 0.0), (-3.0, 0.0), (0.0, 3.0), (0.0, -3.0), (2.2, 2.2), (-2.2, -2.2)]:
            page.evaluate(f"() => window.__GAME_DEBUG__.placeZombie('walker', {target_h['x'] + ox}, {target_h['z'] + oz})")
            chk = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            if chk["remaining"]["walker"] == 0:
                placed = True
                break
        assert placed, f"Could not place test walker near healer {target_h}"
        page.evaluate("() => window.__GAME_DEBUG__.startOutbreak()")
        cured_state = None
        for batch in range(8):
            step_frames(page, 10)
            cured_state = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            print(f"  [Cure batch {batch+1}] phase={cured_state['phase']} cured={cured_state.get('curedCount')} infected={cured_state.get('infectedCount')} t={cured_state['timeLeft']:.1f}", flush=True)
            if (cured_state.get("curedCount") or 0) >= 1 or cured_state["phase"] in ("won", "lost"):
                break
        assert (cured_state.get("curedCount") or 0) >= 1, f"Expected curedCount >= 1, got {cured_state}"
        print("Test 5 Live healer cure PASSED:", cured_state, flush=True)

        # 7. Landscape Config Modal fit check (915x412)
        page.set_viewport_size({"width": 915, "height": 412})
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(0)")
        page.evaluate("() => window.__GAME_DEBUG__.openConfig()")
        page.wait_for_timeout(150)
        snap(page, "06_config_landscape.png")

        browser.close()

    print(f"Console errors: {len(console_errors)}", flush=True)
    for e in console_errors:
        print("  CONSOLE ERR:", e, flush=True)
    print(f"Console warnings: {len(console_warns)}", flush=True)
    for w in console_warns[:10]:
        print("  CONSOLE WARN:", w, flush=True)
    print(f"Page errors: {len(page_errors)}", flush=True)
    for e in page_errors:
        print("  PAGE ERR:", e, flush=True)

    if console_errors or page_errors:
        sys.exit(1)

if __name__ == "__main__":
    main()
