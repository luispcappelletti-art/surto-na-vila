import os
import sys
import math
from playwright.sync_api import sync_playwright

DIST_URL = "file:///home/antigravity/surto-na-vila/dist/index.html"
OUT_DIR = "/home/antigravity/surto-na-vila/screenshots_v22"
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


def check_hud_fit(page, label):
    info = page.evaluate("""() => {
        const btn = document.getElementById('btn-menu').getBoundingClientRect();
        const dom = document.getElementById('hud-dom-pct').getBoundingClientRect();
        const inf = document.getElementById('hud-infected-text').getBoundingClientRect();
        const pill = document.querySelector('.hud-pill').getBoundingClientRect();
        const acts = document.querySelector('.hud-actions').getBoundingClientRect();
        return {
            vw: window.innerWidth,
            menuRight: Math.round(btn.right),
            domHeight: Math.round(dom.height),
            infHeight: Math.round(inf.height),
            pillRight: Math.round(pill.right),
            actsLeft: Math.round(acts.left),
        };
    }""")
    print(f"HUD fit ({label}): {info}", flush=True)
    assert info["menuRight"] <= info["vw"] - 4, f"Menu button clips ({label}): {info}"
    assert info["pillRight"] <= info["actsLeft"] + 1, f"HUD pill overlaps actions ({label}): {info}"
    assert info["domHeight"] <= 22 and info["infHeight"] <= 22, f"HUD domination row wrapped ({label}): {info}"


def check_stuck(label, st, snap_a, snap_b, min_moved_ratio=0.45):
    a_h = {h["id"]: h for h in snap_a["humans"]}
    moved_h = 0
    total_h = 0
    for h in snap_b["humans"]:
        if h["id"] in a_h:
            total_h += 1
            d = math.hypot(h["x"] - a_h[h["id"]]["x"], h["z"] - a_h[h["id"]]["z"])
            if d > 0.10:
                moved_h += 1

    ratio_h = (moved_h / total_h) if total_h else 1.0
    print(f"  [Anti-Stuck {label}] Humans moved: {moved_h}/{total_h} ({ratio_h*100:.0f}%), Zombies: {len(snap_a['zombies'])} -> {len(snap_b['zombies'])}", flush=True)
    hw = st["worldWidth"] * 0.5 + 1.0
    hd = st["worldDepth"] * 0.5 + 1.0
    for ent in snap_b["humans"] + snap_b["zombies"]:
        assert not math.isnan(ent["x"]) and not math.isnan(ent["z"]), f"NaN pos in {label}: {ent}"
        assert abs(ent["x"]) <= hw and abs(ent["z"]) <= hd, f"Out of bounds in {label}: {ent} (lim {hw}x{hd})"
    assert ratio_h >= min_moved_ratio, f"Low movement ratio in {label}: {ratio_h:.2f}"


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

        print("Loading v2.2 game...", flush=True)
        page.goto(DIST_URL, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_function("() => !!window.__GAME_DEBUG__", timeout=25000)
        step_frames(page, 3)

        # 1. Title screen with 4 cities in 2x2 picker
        st_title = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        print("Title state:", st_title, flush=True)
        assert st_title["levelCount"] == 4, f"Expected 4 levels, got {st_title['levelCount']}"
        snap(page, "01_title_4cities.png")

        # 2. Level 4 Metropole Central (42x38, 64 humans) + live % DOMÍNIO + HUD checks
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(3)")
        step_frames(page, 2)
        for zt, zx, zz in [
            ("brute", -2.9, 0.0),
            ("sprinter", 3.1, 0.0),
            ("walker", 0.0, -3.2),
            ("walker", 0.0, 3.2),
            ("sprinter", -12.5, -11.5),
            ("walker", 12.5, 11.5),
        ]:
            page.evaluate(f"() => window.__GAME_DEBUG__.placeZombie('{zt}', {zx}, {zz})")
        page.evaluate("() => window.__GAME_DEBUG__.startOutbreak()")
        s4_a = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        step_frames(page, 18)
        s4_b = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        st4 = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        expected_pct = min(100, round((st4["infectedCount"] / max(1, st4["totalHumans"])) * 100))
        print("Metropole state:", st4, flush=True)
        assert st4["worldWidth"] == 42 and st4["worldDepth"] == 38, f"Unexpected L4 size: {st4}"
        assert st4["totalHumans"] == 64, f"Expected 64 totalHumans in L4, got {st4['totalHumans']}"
        assert st4["dominationPct"] == expected_pct, f"Bad dominationPct: {st4['dominationPct']} vs {expected_pct}"
        check_stuck("Level4_Metropole", st4, s4_a, s4_b, min_moved_ratio=0.45)

        check_hud_fit(page, "412x915")
        page.set_viewport_size({"width": 360, "height": 800})
        page.wait_for_timeout(120)
        check_hud_fit(page, "360x800")
        page.set_viewport_size({"width": 412, "height": 915})
        page.wait_for_timeout(100)
        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [0, 0, 0], angle: 0.56, pitch: 0.78, distance: 62 })")
        snap(page, "02_metropole_overview.png")

        # 3. Live Tactical Actions on Metropole Central (lure, frenzy, emp, spawn)
        live_snap = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        g_live = next((h for h in live_snap["humans"] if h["role"] == "guard"), {"x": 4.2, "z": 3.2})
        z_live = live_snap["zombies"][0] if live_snap["zombies"] else {"x": 0.0, "z": 3.2}
        # Initial bio >= 35 -> cast lure (20)
        r_lure = page.evaluate("() => window.__GAME_DEBUG__.useAction('lure', -6.3, 0.0)")
        print("Action lure:", r_lure, flush=True)
        step_frames(page, 10)
        # Wait for bio regen/infections until >= 25 for frenzy
        for _ in range(8):
            st_chk = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            if st_chk["bioEnergy"] >= 25:
                break
            step_frames(page, 8)
        r_fr = page.evaluate(f"() => window.__GAME_DEBUG__.useAction('frenzy', {z_live['x']}, {z_live['z']})")
        print("Action frenzy:", r_fr, flush=True)
        # Wait for bio >= 30 for emp
        for _ in range(10):
            st_chk = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            if st_chk["bioEnergy"] >= 30:
                break
            step_frames(page, 8)
        r_emp = page.evaluate(f"() => window.__GAME_DEBUG__.useAction('emp', {g_live['x']}, {g_live['z']})")
        print("Action emp:", r_emp, flush=True)
        # Wait briefly and try spawn if enough bio, else keep checking
        z_before_spawn = len(page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")["zombies"])
        r_sp = {"ok": False}
        for _ in range(10):
            st_chk = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            if st_chk["bioEnergy"] >= 40:
                r_sp = page.evaluate("() => window.__GAME_DEBUG__.useAction('spawn', 0.0, -4.4)")
                break
            step_frames(page, 6)
        print("Action spawn:", r_sp, flush=True)
        st_act = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        z_after_spawn = len(page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")["zombies"])
        print(f"After actions state: actionsUsed={st_act['actionsUsed']} bio={st_act['bioEnergy']} dom={st_act['dominationPct']}% z={z_before_spawn}->{z_after_spawn}", flush=True)
        assert st_act["actionsUsed"] >= 3, f"Expected >= 3 actions used, got {st_act['actionsUsed']}"
        if r_sp.get("ok"):
            assert z_after_spawn >= z_before_spawn + 1, "Expected spawn to add zombie!"
        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [0, 0.5, 0], angle: 0.46, pitch: 0.68, distance: 34 })")
        snap(page, "04_live_actions_combat.png")

        # 4. Landscape mode check on Metropole Central (915x412)
        page.set_viewport_size({"width": 915, "height": 412})
        page.wait_for_timeout(150)
        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [0, 0, 0], angle: 0.56, pitch: 0.78, distance: 42 })")
        snap(page, "06_landscape_actions.png")
        page.set_viewport_size({"width": 412, "height": 915})
        page.wait_for_timeout(100)

        # 5. Live Guard EXP & Level-Up Verification + Macro Close-Up
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(0)")
        page.evaluate("""() => window.__GAME_DEBUG__.setLevelConfig(0, {
            walker: 4, sprinter: 0, brute: 0,
            guards: 1, healers: 0, civilians: 20, timeLimit: 90
        })""")
        step_frames(page, 2)
        g_snap = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        g0 = next(h for h in g_snap["humans"] if h["role"] == "guard")
        print("Guard EXP test guard at:", g0, flush=True)
        # Place 2 walkers (4 HP, 15 XP) at 5.2-5.8u walkable spots near g0 so guard defeats them and hits Lv.2+
        placed_w = 0
        for ox, oz in [(5.2, 0.0), (-5.2, 0.0), (0.0, 5.2), (5.6, -1.6), (-5.6, 1.4)]:
            if placed_w >= 2:
                break
            ok = page.evaluate(f"() => window.__GAME_DEBUG__.placeZombie('walker', {g0['x'] + ox}, {g0['z'] + oz})")
            if ok:
                placed_w += 1
        print(f"Placed {placed_w} walkers for guard EXP test", flush=True)
        page.evaluate("() => window.__GAME_DEBUG__.startOutbreak()")
        page.evaluate("() => document.getElementById('btn-speed').click()")
        vet_guard = None
        for b in range(12):
            step_frames(page, 8)
            st_g = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            sn_g = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
            gs = [h for h in sn_g["humans"] if h["role"] == "guard"]
            print(f"  [Guard batch {b+1}] maxLv={st_g['maxGuardLevel']} kills={st_g['guardKills']} t={st_g['timeLeft']:.1f} guards={gs}", flush=True)
            if st_g["maxGuardLevel"] >= 2 and gs:
                vet_guard = gs[0]
                break
        if vet_guard is None:
            sn_g = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
            print("Diagnostic snapshot:", sn_g["zombies"][:6], flush=True)
        assert vet_guard is not None, "Guard did not reach level >= 2 during EXP test!"
        page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{vet_guard['x']}, 0.72, {vet_guard['z']}], angle: 0.55, pitch: 0.34, distance: 5.8 }})")
        snap(page, "03_guard_levelup_macro.png")

        # 6. Enlarged Level 2 (32x32) & Level 3 (34x32) Anti-Stuck Verification
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(1)")
        page.evaluate("() => { window.__GAME_DEBUG__.placeZombie('brute', -2.6, 4.2); window.__GAME_DEBUG__.placeZombie('sprinter', 4.6, -6.2); window.__GAME_DEBUG__.placeZombie('walker', -6.4, -8.6); window.__GAME_DEBUG__.startOutbreak(); }")
        s2_a = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        step_frames(page, 18)
        s2_b = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        st2 = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        print("Level 2 state:", st2, flush=True)
        assert st2["worldWidth"] == 32 and st2["totalHumans"] == 41
        check_stuck("Level2_32x32", st2, s2_a, s2_b, min_moved_ratio=0.45)

        page.evaluate("() => window.__GAME_DEBUG__.startLevel(2)")
        page.evaluate("() => { window.__GAME_DEBUG__.placeZombie('brute', -5.4, -3.2); window.__GAME_DEBUG__.placeZombie('sprinter', -4.8, 5.6); window.__GAME_DEBUG__.placeZombie('walker', -6.4, 1.2); window.__GAME_DEBUG__.startOutbreak(); }")
        s3_a = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        step_frames(page, 20)
        s3_b = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        st3 = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        print("Level 3 state:", st3, flush=True)
        assert st3["worldWidth"] == 34 and st3["totalHumans"] == 50
        check_stuck("Level3_34x32", st3, s3_a, s3_b, min_moved_ratio=0.45)
        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [0.5, 0.8, -0.5], angle: 0.44, pitch: 0.68, distance: 52 })")
        snap(page, "05_large_city_antistuck.png")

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
