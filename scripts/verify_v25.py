import os
import math
from playwright.sync_api import sync_playwright

DIST_URL = "file:///home/antigravity/surto-na-vila/dist/index.html"
OUT_DIR = "/home/antigravity/surto-na-vila/screenshots_v25"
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

        print("Loading v2.5 game...", flush=True)
        page.goto(DIST_URL, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_function("() => !!window.__GAME_DEBUG__", timeout=25000)
        step_frames(page, 2)

        # Test 1: WebAudio synthesizer (including playTitanWindup + upgraded playTitanSmash)
        ok_sfx = page.evaluate("() => window.__GAME_DEBUG__.testGunshots()")
        print("Test 1 SFX (firearms + Titan windup + smash):", ok_sfx, flush=True)
        assert ok_sfx is True
        page.wait_for_timeout(120)

        # Test 2: 4-card Planning Dock Fit (412x915 and 360x800)
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(1)")
        step_frames(page, 2)
        page.evaluate("() => document.querySelector('.z-card.boss-card')?.click()")
        step_frames(page, 2)
        check_hud_fit(page, "planning 412x915")
        check_4card_dock_fit(page, "412x915")
        page.set_viewport_size({"width": 360, "height": 800})
        page.wait_for_timeout(120)
        check_hud_fit(page, "planning 360x800")
        check_4card_dock_fit(page, "360x800")
        page.set_viewport_size({"width": 412, "height": 915})
        page.wait_for_timeout(100)

        # Test 3: Titan Boss Macro + Synchronized 2-Phase Hammer Attack (Windup -> Impact -> Ruins)
        page.evaluate("""() => window.__GAME_DEBUG__.setLevelConfig(0, {
            walker: 0, sprinter: 0, brute: 0, titan: 1,
            guards: 0, healers: 0, civilians: 22, timeLimit: 120
        })""")
        step_frames(page, 2)
        t_pos = place_near(page, "titan", 2.4, -3.6, [(0.0, 0.0), (0.0, -1.0), (-1.4, -0.6), (2.0, -0.8), (-6.8, -2.4)])
        assert t_pos is not None, "Failed to place Titã Boss near Level 1 plaza/buildings!"
        print("Placed Titã L1 at:", t_pos, flush=True)

        # 01_titan_monster_macro.png (planning ambush pose — giant hammer forward-up!)
        # Front-right 3/4 view showing bloated belly, gaping fanged mouth, boils & full demolition hammer
        page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{t_pos[0]}, 1.38, {t_pos[1]}], angle: -0.62, pitch: 0.28, distance: 10.2 }})")
        snap(page, "01_titan_monster_macro.png")

        # Start outbreak at 1x speed so we capture exact windup BEFORE impact!
        page.evaluate("() => window.__GAME_DEBUG__.startOutbreak()")

        windup_captured = False
        impact_captured = False
        ruins_captured = False

        # Phase A: Step until titanSwings >= 1 and capture raised hammer BEFORE impact
        for i in range(70):
            step_frames(page, 1)
            st = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            if st["titanSwings"] >= 1 and st["titanImpacts"] == 0:
                print(f"  [WINDUP start f={i+1}] swings={st['titanSwings']} impacts={st['titanImpacts']} dCount={st['destroyedCount']} t={st['timeLeft']:.2f}", flush=True)
                assert st["destroyedCount"] == 0, f"Destruction happened during windup BEFORE impact! state={st}"
                # Advance up to ~18 frames into windup (stop early if impact fires!) so hammer is hoisted high overhead
                for wf in range(18):
                    step_frames(page, 1)
                    st_w = page.evaluate("() => window.__GAME_DEBUG__.getState()")
                    if st_w["titanImpacts"] > 0:
                        break
                st_w = page.evaluate("() => window.__GAME_DEBUG__.getState()")
                sn_w = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
                tb = [z for z in sn_w["zombies"] if z["type"] == "titan"][0]
                print(f"  [WINDUP snap] swings={st_w['titanSwings']} impacts={st_w['titanImpacts']} dCount={st_w['destroyedCount']} yaw={tb['yaw']} t={st_w['timeLeft']:.2f}", flush=True)
                assert st_w["titanImpacts"] == 0, f"Impact fired too early during windup test: {st_w}"
                assert st_w["destroyedCount"] == 0, f"Destroyed count must be 0 during windup! {st_w}"
                cam_ang = tb["yaw"] - 0.85
                page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{tb['x']}, 1.75, {tb['z']}], angle: {cam_ang:.2f}, pitch: 0.28, distance: 12.2 }})")
                snap(page, "02_hammer_windup.png")
                windup_captured = True
                break

        assert windup_captured, "Titã Boss never started a hammer swing in Test 3!"

        # Phase B: Step 1 frame at a time until titanImpacts >= 1 (exact slam moment!)
        for i in range(40):
            step_frames(page, 1)
            st = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            if st["titanImpacts"] >= 1:
                sn_imp = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
                tb = [z for z in sn_imp["zombies"] if z["type"] == "titan"][0]
                print(f"  [IMPACT snap f={i+1}] swings={st['titanSwings']} impacts={st['titanImpacts']} dCount={st['destroyedCount']} dBldg={st['destroyedBuildings']} inf={st['infectedCount']}", flush=True)
                # Let 2 frames run so flying 3D masonry bricks & dust billows expand clearly!
                step_frames(page, 2)
                st_imp2 = page.evaluate("() => window.__GAME_DEBUG__.getState()")
                print(f"  [IMPACT+2f] dCount={st_imp2['destroyedCount']} dBldg={st_imp2['destroyedBuildings']} inf={st_imp2['infectedCount']}", flush=True)
                imp_x = tb["x"] + math.sin(tb["yaw"]) * 2.1
                imp_z = tb["z"] + math.cos(tb["yaw"]) * 2.1
                page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{imp_x:.2f}, 0.95, {imp_z:.2f}], angle: {tb['yaw'] - 0.92:.2f}, pitch: 0.44, distance: 13.8 }})")
                snap(page, "03_hammer_impact_destruction.png")
                impact_captured = True
                break

        assert impact_captured, "Titã Boss never completed a hammer impact in Test 3!"

        # Phase C: Wait for building collapse + rubble aftermath (switch to 2x speed to advance fast)
        page.evaluate("() => document.getElementById('btn-speed').click()")
        for b in range(25):
            step_frames(page, 6)
            st_r = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            print(f"  [RUINS batch {b+1}] impacts={st_r['titanImpacts']} dCount={st_r['destroyedCount']} dBldg={st_r['destroyedBuildings']} dom={st_r['dominationPct']}% back={st_r['backwardsShots']}", flush=True)
            assert st_r["backwardsShots"] == 0, f"Backwards shot in Test 3: {st_r}"
            if st_r["destroyedBuildings"] >= 1 and b >= 3:
                ruins_captured = True
                break

        st3_end = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        assert st3_end["destroyedBuildings"] >= 1, f"Expected destroyedBuildings >= 1 after hammer blows, got {st3_end}"
        assert st3_end["backwardsShots"] == 0
        sn3_end = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        t3_end = [z for z in sn3_end["zombies"] if z["type"] == "titan"]
        fx, fz = (t3_end[0]["x"], t3_end[0]["z"]) if t3_end else (t_pos[0], t_pos[1])
        page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{fx:.2f}, 0.75, {fz:.2f}], angle: 0.58, pitch: 0.62, distance: 19.5 }})")
        snap(page, "04_ruins_aftermath.png")

        # Test 4: Guard-First Priority & Slow Lumbering Speed
        page.evaluate("""() => window.__GAME_DEBUG__.setLevelConfig(0, {
            walker: 0, sprinter: 0, brute: 0, titan: 1,
            guards: 2, healers: 0, civilians: 14, timeLimit: 120
        })""")
        step_frames(page, 2)
        sn4 = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        civs4 = [h for h in sn4["humans"] if h["role"] == "civilian"]
        guards4 = [h for h in sn4["humans"] if h["role"] == "guard"]
        assert len(guards4) == 2 and len(civs4) >= 1

        # Search walkable grid for a spot closer to a civilian (>=3.3u away so no immediate swing!) than to any guard
        candidates = []
        for gx in range(-12, 13, 2):
            for gz in range(-10, 11, 2):
                d_civ = min(math.hypot(gx - c["x"], gz - c["z"]) for c in civs4)
                d_grd = min(math.hypot(gx - g["x"], gz - g["z"]) for g in guards4)
                if d_civ >= 3.3 and d_grd > d_civ + 1.0:
                    candidates.append((d_grd - d_civ, gx, gz, d_civ, d_grd))
        candidates.sort(reverse=True)
        tc_pos = None
        for _, gx, gz, d_civ, d_grd in candidates:
            ok = page.evaluate(f"() => window.__GAME_DEBUG__.placeZombie('titan', {gx}, {gz})")
            if ok:
                tc_pos = (gx, gz)
                min_c_d, min_g_d = d_civ, d_grd
                break
        if tc_pos is None:
            # Fallback near distant civilian
            best_civ = max(civs4, key=lambda c: min(math.hypot(c["x"] - g["x"], c["z"] - g["z"]) for g in guards4))
            tc_pos = place_near(page, "titan", best_civ["x"], best_civ["z"], [(3.8, 0.0), (-3.8, 0.0), (0.0, 3.8), (0.0, -3.8), (3.4, 2.0)])
            assert tc_pos is not None, "Failed to place Titã for Test 4!"
            min_g_d = min(math.hypot(tc_pos[0] - g["x"], tc_pos[1] - g["z"]) for g in guards4)
            min_c_d = min(math.hypot(tc_pos[0] - c["x"], tc_pos[1] - c["z"]) for c in civs4)
        print(f"Test 4 placement: tc={tc_pos} distToGuard={min_g_d:.2f} distToCiv={min_c_d:.2f}", flush=True)

        page.evaluate("() => window.__GAME_DEBUG__.startOutbreak()")
        step_frames(page, 3)
        st4_a = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        sn4_a = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        t4_a = [z for z in sn4_a["zombies"] if z["type"] == "titan"][0]
        assert st4_a["titanTargetRole"] == "guard", f"Expected Titan to prioritize guard over closer civilian! got {st4_a}"

        # Measure Titan's movement speed across 12 frames (1x speed)
        step_frames(page, 12)
        st4_b = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        sn4_b = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        t4_b = [z for z in sn4_b["zombies"] if z["type"] == "titan"][0]
        dt_sim = max(0.05, st4_a["timeLeft"] - st4_b["timeLeft"])
        moved_t = math.hypot(t4_b["x"] - t4_a["x"], t4_b["z"] - t4_a["z"])
        est_speed = moved_t / dt_sim
        print(f"Test 4 guard chase: targetRole={st4_b['titanTargetRole']} swinging={t4_b.get('swinging')} moved={moved_t:.2f} dt={dt_sim:.2f} estSpeed={est_speed:.2f} u/s back={st4_b['backwardsShots']}", flush=True)
        assert st4_b["titanTargetRole"] == "guard", f"Expected Titan to stay locked on guard! got {st4_b}"
        if not t4_a.get("swinging") and not t4_b.get("swinging"):
            assert 0.65 <= est_speed <= 1.45, f"Titan walking speed out of range (expected 0.65..1.45): estSpeed={est_speed:.2f}"
        else:
            assert est_speed <= 1.45, f"Titan moving too fast! estSpeed={est_speed:.2f}"
        assert st4_b["backwardsShots"] == 0

        # Frame camera midway between Titan and closest living guard
        g4_b = [h for h in sn4_b["humans"] if h["role"] == "guard"]
        if g4_b:
            ng = min(g4_b, key=lambda g: math.hypot(g["x"] - t4_b["x"], g["z"] - t4_b["z"]))
            mx = (t4_b["x"] + ng["x"]) * 0.5
            mz = (t4_b["z"] + ng["z"]) * 0.5
            dist_tg = math.hypot(ng["x"] - t4_b["x"], ng["z"] - t4_b["z"])
            cam_d = max(12.5, min(26.0, dist_tg * 1.45 + 6.5))
            page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{mx:.2f}, 0.8, {mz:.2f}], angle: 0.56, pitch: 0.58, distance: {cam_d:.2f} }})")
        snap(page, "05_titan_chasing_guards.png")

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

        for b in range(28):
            step_frames(page, 6)
            st5 = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            print(f"  [METR batch {b+1}] swings={st5['titanSwings']} impacts={st5['titanImpacts']} dCount={st5['destroyedCount']} dBldg={st5['destroyedBuildings']} dom={st5['dominationPct']}% back={st5['backwardsShots']} role={st5['titanTargetRole']}", flush=True)
            assert st5["backwardsShots"] == 0, f"Backwards shot in Metrópole test: {st5}"
            if st5["titanImpacts"] >= 1 and st5["destroyedCount"] >= 2 and b >= 4:
                break

        st5_final = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        assert st5_final["worldWidth"] == 42 and st5_final["worldDepth"] == 38 and st5_final["totalHumans"] == 64
        assert st5_final["titanImpacts"] >= 1, f"Expected titanImpacts >= 1 in Metrópole, got {st5_final}"
        assert st5_final["destroyedCount"] >= 2, f"Expected destroyedCount >= 2 in Metrópole, got {st5_final}"
        assert st5_final["backwardsShots"] == 0
        check_hud_fit(page, "metropole 412x915")

        sn5_end = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        t5 = [z for z in sn5_end["zombies"] if z["type"] == "titan"]
        mx, mz = (t5[0]["x"], t5[0]["z"]) if t5 else (0.0, -3.2)
        page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{mx:.2f}, 0.8, {mz:.2f}], angle: 0.56, pitch: 0.64, distance: 26.5 }})")
        snap(page, "06_metropole_v25.png")

        # Verify clean restart restores all destroyed buildings/props
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(3)")
        step_frames(page, 2)
        st_reset = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        print("Restart check:", {k: st_reset[k] for k in ("destroyedCount", "destroyedBuildings", "titanSwings", "titanImpacts", "phase")}, flush=True)
        assert st_reset["destroyedCount"] == 0 and st_reset["destroyedBuildings"] == 0

        browser.close()

    print(f"Console errors ({len(console_errors)}): {console_errors}", flush=True)
    print(f"Console warnings ({len(console_warns)}): {console_warns}", flush=True)
    print(f"Page errors ({len(page_errors)}): {page_errors}", flush=True)
    assert len(console_errors) == 0, f"Console errors found: {console_errors}"
    assert len(console_warns) == 0, f"Console warnings found: {console_warns}"
    assert len(page_errors) == 0, f"Page errors found: {page_errors}"
    print("ALL v2.5 VERIFICATION CHECKS PASSED!", flush=True)


if __name__ == "__main__":
    main()
