import os
import sys
import math
from playwright.sync_api import sync_playwright

DIST_URL = "file:///home/antigravity/surto-na-vila/dist/index.html"
OUT_DIR = "/home/antigravity/surto-na-vila/screenshots_v23"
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


def place_near(page, ztype, tx, tz, offsets):
    for ox, oz in offsets:
        ok = page.evaluate(f"() => window.__GAME_DEBUG__.placeZombie('{ztype}', {tx + ox}, {tz + oz})")
        if ok:
            return True
    return False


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
                "--autoplay-policy=no-user-gesture-required",
            ]
        )
        page = browser.new_page(viewport={"width": 412, "height": 915}, device_scale_factor=1)
        page.on("console", lambda msg: (
            console_errors.append(msg.text) if msg.type == "error"
            else console_warns.append(msg.text) if msg.type == "warning"
            else None
        ))
        page.on("pageerror", lambda err: page_errors.append(str(err)))

        print("Loading v2.3 game...", flush=True)
        page.goto(DIST_URL, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_function("() => !!window.__GAME_DEBUG__", timeout=25000)
        step_frames(page, 2)

        # Test 1: WebAudio multi-layered firearm synthesizer (no errors/warnings!)
        ok_sfx = page.evaluate("() => window.__GAME_DEBUG__.testGunshots()")
        print("Test 1 SFX firearm test:", ok_sfx, flush=True)
        assert ok_sfx is True
        page.wait_for_timeout(150)

        # Test 2: 2-Guard -> Last Stand Minigun Activation + Aggressive Spray
        page.evaluate("""() => window.__GAME_DEBUG__.setLevelConfig(0, {
            walker: 5, sprinter: 0, brute: 1,
            guards: 2, healers: 0, civilians: 18, timeLimit: 90
        })""")
        step_frames(page, 2)
        sn = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        guards = [h for h in sn["humans"] if h["role"] == "guard"]
        assert len(guards) == 2, f"Expected 2 guards, got {guards}"
        g0, g1 = guards[0], guards[1]
        print("Test 2 guards:", g0, g1, flush=True)

        # Drop brute + 2 walkers right on g1 to infect g1 quickly
        place_near(page, "brute", g1["x"], g1["z"], [(0.8, 0.0), (-0.8, 0.0), (0.0, 0.8), (0.0, -0.8), (1.1, 0.8)])
        place_near(page, "walker", g1["x"], g1["z"], [(-1.3, 0.4), (0.4, 1.3), (-0.6, -1.3), (1.3, -0.6)])
        place_near(page, "walker", g1["x"], g1["z"], [(0.2, -1.4), (-1.4, -0.5), (1.4, 0.3)])
        # Drop 2 walkers 5.0-6.2u from g0 so Last Stand g0 sprays hot tracers immediately!
        place_near(page, "walker", g0["x"], g0["z"], [(5.4, 0.0), (-5.4, 0.0), (0.0, 5.2), (5.0, -2.0)])
        place_near(page, "walker", g0["x"], g0["z"], [(5.8, 1.2), (-5.0, 1.6), (4.4, -3.2), (0.0, -5.0)])

        page.evaluate("() => window.__GAME_DEBUG__.startOutbreak()")
        page.evaluate("() => document.getElementById('btn-speed').click()")
        ls_guard = None
        for b in range(18):
            step_frames(page, 6)
            st = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            sn_now = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
            alive_g = [h for h in sn_now["humans"] if h["role"] == "guard"]
            print(f"  [LS batch {b+1}] ls={st['lastStandActive']} shots={st['lastStandShots']} kills={st['guardKills']} dom={st['dominationPct']}% t={st['timeLeft']:.1f} g_alive={len(alive_g)}", flush=True)
            if st["lastStandActive"] and st["lastStandShots"] >= 6 and alive_g:
                ls_guard = alive_g[0]
                break
        if ls_guard is None:
            st = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            print("Diagnostic LS state:", st, flush=True)
        assert ls_guard is not None, "Expected Last Stand guard alive with >= 6 minigun shots!"
        assert ls_guard["lastStand"] is True, f"Expected lastStand=True on {ls_guard}"

        # Capture macro close-up showing the 6-barrel rotary minigun & crimson Last Stand visuals!
        page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{ls_guard['x']}, 0.72, {ls_guard['z']}], angle: 0.75, pitch: 0.30, distance: 5.5 }})")
        snap(page, "01_last_stand_macro.png")

        # Step 2 quick frames to catch mid-burst tracers & muzzle flash from mid-range
        step_frames(page, 2)
        sn_mid = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        alive_g = [h for h in sn_mid["humans"] if h["role"] == "guard"]
        focus_g = alive_g[0] if alive_g else ls_guard
        page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{focus_g['x']}, 0.65, {focus_g['z']}], angle: 0.48, pitch: 0.50, distance: 13.5 }})")
        snap(page, "02_last_stand_spray.png")

        # Test 3: Single-Guard >= 35% Domination Trigger
        page.evaluate("""() => window.__GAME_DEBUG__.setLevelConfig(0, {
            walker: 5, sprinter: 3, brute: 1,
            guards: 1, healers: 0, civilians: 14, timeLimit: 90
        })""")
        step_frames(page, 2)
        # Place zombies away from g0 across campinho & street so domination hits >= 35%
        for zt, zx, zz in [
            ("brute", -6.6, -1.6),
            ("sprinter", -7.8, 1.0),
            ("sprinter", -5.2, 5.5),
            ("walker", -8.2, 5.5),
            ("walker", 8.6, 5.5),
            ("walker", 8.6, -1.0),
        ]:
            page.evaluate(f"() => window.__GAME_DEBUG__.placeZombie('{zt}', {zx}, {zz})")
        page.evaluate("() => window.__GAME_DEBUG__.startOutbreak()")
        page.evaluate("() => document.getElementById('btn-speed').click()")
        dom_ls_ok = False
        for b in range(18):
            step_frames(page, 6)
            st3 = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            print(f"  [SingleG batch {b+1}] dom={st3['dominationPct']}% ls={st3['lastStandActive']} shots={st3['lastStandShots']} phase={st3['phase']}", flush=True)
            if st3["lastStandActive"]:
                dom_ls_ok = True
                break
        assert dom_ls_ok, "Expected single-guard Last Stand to activate when dominationPct >= 35%!"

        # Test 4: Metrópole Central (42x38, 64 humans) Regression + HUD Fit
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(3)")
        step_frames(page, 2)
        for zt, zx, zz in [
            ("brute", -2.9, 0.0),
            ("sprinter", 3.1, 0.0),
            ("walker", 0.0, -3.2),
            ("walker", 0.0, 3.2),
        ]:
            page.evaluate(f"() => window.__GAME_DEBUG__.placeZombie('{zt}', {zx}, {zz})")
        page.evaluate("() => window.__GAME_DEBUG__.startOutbreak()")
        step_frames(page, 12)
        st4 = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        assert st4["worldWidth"] == 42 and st4["worldDepth"] == 38 and st4["totalHumans"] == 64
        check_hud_fit(page, "412x915")
        page.set_viewport_size({"width": 360, "height": 800})
        page.wait_for_timeout(120)
        check_hud_fit(page, "360x800")
        page.set_viewport_size({"width": 412, "height": 915})
        page.wait_for_timeout(100)
        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [0, 0, 0], angle: 0.56, pitch: 0.78, distance: 62 })")
        snap(page, "03_metropole_v23.png")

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
