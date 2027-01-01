import os
import sys
import math
from playwright.sync_api import sync_playwright

DIST_URL = "file:///home/antigravity/surto-na-vila/dist/index.html"
OUT_DIR = "/home/antigravity/surto-na-vila/screenshots_v24"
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


def check_4card_dock_fit(page, label):
    info = page.evaluate("""() => {
        const row = document.getElementById('zombie-cards');
        const cards = [...row.querySelectorAll('.z-card')];
        const rowRect = row.getBoundingClientRect();
        const rects = cards.map(c => {
            const r = c.getBoundingClientRect();
            return {
                name: c.querySelector('.z-name')?.textContent || '',
                left: Math.round(r.left),
                right: Math.round(r.right),
                width: Math.round(r.width),
                boss: c.classList.contains('boss-card'),
                selected: c.classList.contains('selected'),
            };
        });
        return {
            vw: window.innerWidth,
            cardCount: cards.length,
            rowRight: Math.round(rowRect.right),
            scrollOverflow: row.scrollWidth - row.clientWidth,
            rects,
        };
    }""")
    print(f"4-card dock ({label}): {info}", flush=True)
    assert info["cardCount"] == 4, f"Expected 4 zombie cards ({label}): {info}"
    assert info["scrollOverflow"] <= 1, f"4-card dock overflows horizontally ({label}): {info}"
    for rc in info["rects"]:
        assert rc["left"] >= 2 and rc["right"] <= info["vw"] - 2, f"Card clips viewport ({label}): {rc}"


def place_near(page, ztype, tx, tz, offsets):
    for ox, oz in offsets:
        ok = page.evaluate(f"() => window.__GAME_DEBUG__.placeZombie('{ztype}', {tx + ox}, {tz + oz})")
        if ok:
            return (tx + ox, tz + oz)
    return None


def angle_diff(a, b):
    d = b - a
    while d > math.pi:
        d -= math.pi * 2
    while d < -math.pi:
        d += math.pi * 2
    return d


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

        print("Loading v2.4 game...", flush=True)
        page.goto(DIST_URL, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_function("() => !!window.__GAME_DEBUG__", timeout=25000)
        step_frames(page, 2)

        # Test 1: WebAudio firearm + Titan smash synthesizer
        ok_sfx = page.evaluate("() => window.__GAME_DEBUG__.testGunshots()")
        print("Test 1 SFX (firearms + Titan smash):", ok_sfx, flush=True)
        assert ok_sfx is True
        page.wait_for_timeout(120)

        # Test 2: 4-card Planning Dock Fit (Level 2 has walker, sprinter, brute, titan)
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(1)")
        step_frames(page, 2)
        page.evaluate("() => document.querySelector('.z-card.boss-card')?.click()")
        step_frames(page, 2)
        check_hud_fit(page, "planning 412x915")
        check_4card_dock_fit(page, "412x915")
        snap(page, "02_planning_titan_card.png")

        page.set_viewport_size({"width": 360, "height": 800})
        page.wait_for_timeout(120)
        check_hud_fit(page, "planning 360x800")
        check_4card_dock_fit(page, "360x800")
        page.set_viewport_size({"width": 412, "height": 915})
        page.wait_for_timeout(100)

        # Test 3: Guard Turn-Before-Fire & Zero Backwards Shots (normal + Last Stand)
        page.evaluate("""() => window.__GAME_DEBUG__.setLevelConfig(0, {
            walker: 5, sprinter: 0, brute: 1, titan: 0,
            guards: 2, healers: 0, civilians: 18, timeLimit: 90
        })""")
        step_frames(page, 2)
        sn = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        guards = [h for h in sn["humans"] if h["role"] == "guard"]
        assert len(guards) == 2, f"Expected 2 guards, got {guards}"
        g0, g1 = guards[0], guards[1]
        print("Test 3 guards:", g0, g1, flush=True)

        # Infect g1 quickly so g0 enters Last Stand; place one zombie behind g0!
        place_near(page, "brute", g1["x"], g1["z"], [(0.8, 0.0), (-0.8, 0.0), (0.0, 0.8), (0.0, -0.8), (1.1, 0.8)])
        place_near(page, "walker", g1["x"], g1["z"], [(-1.3, 0.4), (0.4, 1.3), (-0.6, -1.3), (1.3, -0.6)])
        place_near(page, "walker", g1["x"], g1["z"], [(0.2, -1.4), (-1.4, -0.5), (1.4, 0.3)])

        back_yaw = g0["yaw"] + math.pi
        bx = math.sin(back_yaw) * 4.4
        bz = math.cos(back_yaw) * 4.4
        place_near(page, "walker", g0["x"], g0["z"], [(bx, bz), (5.0, 0.0), (-5.0, 0.0), (0.0, 4.8)])
        place_near(page, "walker", g0["x"], g0["z"], [(5.4, 0.8), (-5.2, 1.2), (4.4, -3.0), (0.0, -4.8)])
        place_near(page, "walker", g0["x"], g0["z"], [(3.6, 3.6), (-3.6, 3.6), (3.6, -3.6), (-3.6, -3.6)])

        page.evaluate("() => window.__GAME_DEBUG__.startOutbreak()")
        page.evaluate("() => document.getElementById('btn-speed').click()")
        aim_guard = None
        for b in range(22):
            step_frames(page, 6)
            st = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            sn_now = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
            alive_g = [h for h in sn_now["humans"] if h["role"] == "guard"]
            print(f"  [AIM batch {b+1}] shots={st['guardShots']} lsShots={st['lastStandShots']} back={st['backwardsShots']} ls={st['lastStandActive']} g_alive={len(alive_g)} t={st['timeLeft']:.1f}", flush=True)
            assert st["backwardsShots"] == 0, f"Guard/healer shot backwards! state={st}"

            for hg in alive_g:
                if hg.get("aiming") and sn_now["zombies"]:
                    # Verify aiming guard is aligned reasonably toward some visible zombie in range
                    min_err = min(
                        abs(angle_diff(hg["yaw"], math.atan2(zv["x"] - hg["x"], zv["z"] - hg["z"])))
                        for zv in sn_now["zombies"]
                        if math.hypot(zv["x"] - hg["x"], zv["z"] - hg["z"]) <= 11.0
                    ) if any(math.hypot(zv["x"] - hg["x"], zv["z"] - hg["z"]) <= 11.0 for zv in sn_now["zombies"]) else 0
                    aim_guard = hg
                    print(f"    -> Guard {hg['id']} aiming yaw={hg['yaw']} minErr={min_err:.2f} ls={hg['lastStand']}", flush=True)

            if st["guardShots"] >= 6 and st["lastStandShots"] >= 5 and alive_g:
                aim_guard = alive_g[0]
                break

        st3_final = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        assert st3_final["guardShots"] >= 6, f"Expected guardShots >= 6, got {st3_final}"
        assert st3_final["lastStandShots"] >= 5, f"Expected lastStandShots >= 5, got {st3_final}"
        assert st3_final["backwardsShots"] == 0, f"Expected backwardsShots === 0, got {st3_final}"
        assert aim_guard is not None, "Expected an aiming/firing guard to photograph!"

        # Angle camera 3/4 to the side of the guard's yaw so horizontal barrel + aiming stance shine
        cam_ang = aim_guard["yaw"] + math.pi * 0.62
        page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{aim_guard['x']}, 0.68, {aim_guard['z']}], angle: {cam_ang:.2f}, pitch: 0.28, distance: 5.2 }})")
        snap(page, "01_guard_aim_macro.png")

        # Also grab a quick visual check of a normal (non-Last Stand) guard aiming horizontally before upgrading/LS
        page.evaluate("""() => window.__GAME_DEBUG__.setLevelConfig(0, {
            walker: 2, sprinter: 0, brute: 0, titan: 0,
            guards: 2, healers: 0, civilians: 18, timeLimit: 90
        })""")
        step_frames(page, 2)
        sn_ng = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        ng0 = [h for h in sn_ng["humans"] if h["role"] == "guard"][0]
        place_near(page, "walker", ng0["x"], ng0["z"], [(4.8, 0.0), (-4.8, 0.0), (0.0, 4.6), (0.0, -4.6)])
        page.evaluate("() => window.__GAME_DEBUG__.startOutbreak()")
        step_frames(page, 6)
        sn_ng2 = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        ng0_now = [h for h in sn_ng2["humans"] if h["id"] == ng0["id"]][0]
        page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{ng0_now['x']}, 0.68, {ng0_now['z']}], angle: {ng0_now['yaw'] + math.pi * 0.62:.2f}, pitch: 0.28, distance: 5.0 }})")
        snap(page, "06_normal_guard_aim.png")

        # Test 4: Titã Boss Macro & City Destruction on Level 1 (wait for full rubble collapse!)
        page.evaluate("""() => window.__GAME_DEBUG__.setLevelConfig(0, {
            walker: 1, sprinter: 0, brute: 0, titan: 1,
            guards: 1, healers: 0, civilians: 20, timeLimit: 90
        })""")
        step_frames(page, 2)
        t_pos = place_near(page, "titan", 2.4, -3.6, [(0.0, 0.0), (0.0, -1.0), (-1.4, -0.6), (2.0, -0.8), (-7.0, -2.6)])
        assert t_pos is not None, "Failed to place Titã Boss near plaza/buildings!"
        place_near(page, "walker", -6.4, -1.6, [(0.0, 0.0), (1.0, 0.5), (-1.0, 0.5)])
        page.evaluate("() => window.__GAME_DEBUG__.startOutbreak()")
        step_frames(page, 3)

        sn_t = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        titans = [z for z in sn_t["zombies"] if z["type"] == "titan"]
        assert len(titans) >= 1, f"Expected Titã Boss alive, got {sn_t['zombies']}"
        tb = titans[0]
        # 3/4 front macro angle facing Titã's horns, glowing chest fissures, dorsal spikes & club fists
        t_ang = tb["yaw"] + 0.55
        page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{tb['x']}, 1.35, {tb['z']}], angle: {t_ang:.2f}, pitch: 0.34, distance: 9.2 }})")
        snap(page, "03_titan_boss_macro.png")

        page.evaluate("() => document.getElementById('btn-speed').click()")
        for b in range(20):
            step_frames(page, 6)
            st4 = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            print(f"  [TITAN L1 batch {b+1}] dCount={st4['destroyedCount']} dBldg={st4['destroyedBuildings']} dom={st4['dominationPct']}% back={st4['backwardsShots']} t={st4['timeLeft']:.1f}", flush=True)
            assert st4["backwardsShots"] == 0, f"Backwards shot during Titan L1 test: {st4}"
            if st4["destroyedBuildings"] >= 1 and st4["destroyedCount"] >= 2 and b >= 3:
                break

        st4_final = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        assert st4_final["destroyedBuildings"] >= 1, f"Expected destroyedBuildings >= 1, got {st4_final}"
        assert st4_final["destroyedCount"] >= 2, f"Expected destroyedCount >= 2, got {st4_final}"

        sn4_end = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        t_end = [z for z in sn4_end["zombies"] if z["type"] == "titan"]
        fx, fz = (t_end[0]["x"], t_end[0]["z"]) if t_end else (t_pos[0], t_pos[1])
        page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{fx}, 0.8, {fz}], angle: 0.62, pitch: 0.66, distance: 20.5 }})")
        snap(page, "04_city_destruction.png")

        # Test 5: Metrópole Central Rampage + Clean Restart Restoration
        page.evaluate("""() => window.__GAME_DEBUG__.setLevelConfig(3, {
            walker: 4, sprinter: 3, brute: 2, titan: 1,
            guards: 5, healers: 3, civilians: 56, timeLimit: 120
        })""")
        step_frames(page, 2)
        tm_pos = place_near(page, "titan", 0.0, -3.2, [(0.0, 0.0), (-3.2, 0.0), (3.2, 0.0), (0.0, 3.2), (-2.8, -2.8)])
        assert tm_pos is not None, "Failed to place Titã Boss in Metrópole Central!"
        place_near(page, "brute", -3.2, 0.0, [(0.0, 0.0), (-0.8, 0.8), (0.4, -1.0)])
        place_near(page, "sprinter", 3.2, 0.0, [(0.0, 0.0), (0.8, 0.8), (-0.4, 1.0)])
        place_near(page, "walker", 0.0, 3.2, [(0.0, 0.0), (1.0, 0.5), (-1.0, 0.5)])
        page.evaluate("() => window.__GAME_DEBUG__.startOutbreak()")
        page.evaluate("() => document.getElementById('btn-speed').click()")

        for b in range(22):
            step_frames(page, 6)
            st5 = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            print(f"  [METR batch {b+1}] dCount={st5['destroyedCount']} dBldg={st5['destroyedBuildings']} dom={st5['dominationPct']}% back={st5['backwardsShots']} t={st5['timeLeft']:.1f}", flush=True)
            assert st5["backwardsShots"] == 0, f"Backwards shot in Metrópole test: {st5}"
            if st5["destroyedCount"] >= 3 and b >= 3:
                break

        st5_final = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        assert st5_final["worldWidth"] == 42 and st5_final["worldDepth"] == 38 and st5_final["totalHumans"] == 64
        assert st5_final["destroyedCount"] >= 3, f"Expected destroyedCount >= 3 in Metrópole, got {st5_final}"
        assert st5_final["backwardsShots"] == 0
        check_hud_fit(page, "metropole 412x915")

        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [0.0, 0.8, -0.5], angle: 0.54, pitch: 0.68, distance: 29.0 })")
        snap(page, "05_metropole_titan_rampage.png")

        # Verify clean restart restores all buildings/obstacles
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(3)")
        step_frames(page, 2)
        st_reset = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        print("After restart state:", st_reset["destroyedCount"], st_reset["destroyedBuildings"], st_reset["phase"], flush=True)
        assert st_reset["destroyedCount"] == 0 and st_reset["destroyedBuildings"] == 0, f"Restart failed to restore: {st_reset}"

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

    if console_errors or console_warns or page_errors:
        sys.exit(1)


if __name__ == "__main__":
    main()
