import os
import math
from playwright.sync_api import sync_playwright

DIST_URL = "file:///home/antigravity/surto-na-vila/dist/index.html"
OUT_DIR = "/home/antigravity/surto-na-vila/screenshots_v26"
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
        const timerTxt = document.getElementById('hud-timer')?.textContent || '';
        return {
            vw: window.innerWidth,
            menuRight: Math.round(btn.right),
            domHeight: Math.round(dom.height),
            infHeight: Math.round(inf.height),
            pillRight: Math.round(pill.right),
            actsLeft: Math.round(acts.left),
            timerTxt,
        };
    }""")
    print(f"HUD fit ({label}): {info}", flush=True)
    assert info["menuRight"] <= info["vw"] - 4, f"Menu button clips ({label}): {info}"
    assert info["pillRight"] <= info["actsLeft"] + 1, f"HUD pill overlaps actions ({label}): {info}"
    assert info["domHeight"] <= 22 and info["infHeight"] <= 22, f"HUD domination row wrapped ({label}): {info}"
    return info


def check_4card_dock_fit(page, label):
    info = page.evaluate("""() => {
        const row = document.getElementById('zombie-cards');
        const cards = [...row.querySelectorAll('.z-card')];
        const rowRect = row.getBoundingClientRect();
        const rects = cards.map(c => {
            const r = c.getBoundingClientRect();
            return {
                type: c.dataset.type || '',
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
        assert rc["type"] != "minion" and "Fraco" not in rc["name"], f"Minion leaked into dock! {rc}"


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

        print("Loading v2.6 game...", flush=True)
        page.goto(DIST_URL, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_function("() => !!window.__GAME_DEBUG__", timeout=25000)
        step_frames(page, 2)

        # Test 1: SFX + Mode Picker + HUD/Dock fit + Config Modal (no Tempo, Quartéis row in barracks mode)
        ok_sfx = page.evaluate("() => window.__GAME_DEBUG__.testGunshots()")
        print("Test 1 SFX:", ok_sfx, flush=True)
        assert ok_sfx is True

        # Check title mode picker switches cleanly
        page.evaluate("() => document.querySelector('.mode-pill[data-mode=\"barracks\"]')?.click()")
        step_frames(page, 2)
        st_m1 = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        assert st_m1["gameMode"] == "barracks" and st_m1["barracksTotal"] == 1, f"Expected barracks mode L1: {st_m1}"
        # Check config modal in barracks mode
        page.evaluate("() => window.__GAME_DEBUG__.openConfig()")
        page.wait_for_timeout(120)
        cfg_b = page.evaluate("""() => {
            const names = [...document.querySelectorAll('#config-modal .cfg-name')].map(el => el.textContent);
            return names;
        }""")
        print("Config rows (barracks):", cfg_b, flush=True)
        assert all("Tempo" not in n for n in cfg_b), f"Tempo row should be removed! {cfg_b}"
        assert any("Quartéis" in n for n in cfg_b), f"Missing Quartéis row in barracks mode! {cfg_b}"
        page.evaluate("() => window.__GAME_DEBUG__.closeConfig()")

        # Switch back to classic mode for Tests 2-4
        page.evaluate("() => document.querySelector('.mode-pill[data-mode=\"classic\"]')?.click()")
        step_frames(page, 2)
        st_m0 = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        assert st_m0["gameMode"] == "classic" and st_m0["barracksTotal"] == 0, f"Expected classic mode L1: {st_m0}"
        page.evaluate("() => window.__GAME_DEBUG__.openConfig()")
        page.wait_for_timeout(120)
        cfg_c = page.evaluate("""() => [...document.querySelectorAll('#config-modal .cfg-name')].map(el => el.textContent)""")
        print("Config rows (classic):", cfg_c, flush=True)
        assert all("Tempo" not in n for n in cfg_c), f"Tempo row should be removed! {cfg_c}"
        assert all("Quartéis" not in n for n in cfg_c), f"Quartéis row should not show in classic mode! {cfg_c}"
        page.evaluate("() => window.__GAME_DEBUG__.closeConfig()")

        # Check HUD fit & 4-card dock fit at 412x915 and 360x800 (Level 2 has all 4 placeable types)
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(1)")
        step_frames(page, 2)
        page.evaluate("() => document.querySelector('.z-card.boss-card')?.click()")
        step_frames(page, 2)
        hud_412 = check_hud_fit(page, "planning 412x915")
        assert hud_412["timerTxt"] == "∞", f"Expected ∞ timer in planning, got {hud_412['timerTxt']}"
        check_4card_dock_fit(page, "412x915")
        page.set_viewport_size({"width": 360, "height": 800})
        page.wait_for_timeout(120)
        check_hud_fit(page, "planning 360x800")
        check_4card_dock_fit(page, "360x800")
        page.set_viewport_size({"width": 412, "height": 915})
        page.wait_for_timeout(100)

        # Test 2: Concept-Art Redesigned Titã Boss Macro (01_titan_concept_macro.png)
        page.evaluate("""() => window.__GAME_DEBUG__.setLevelConfig(0, {
            walker: 0, sprinter: 0, brute: 0, titan: 1,
            guards: 2, healers: 0, civilians: 18
        })""")
        step_frames(page, 2)
        sn_plan = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
        civs_p = [h for h in sn_plan["humans"] if h["role"] == "civilian"]
        guards_p = [h for h in sn_plan["humans"] if h["role"] == "guard"]
        print(f"Test 2/3 setup: civs={len(civs_p)} guards={len(guards_p)}", flush=True)

        t_pos = place_near(page, "titan", 2.4, -3.6, [(0.0, 0.0), (0.0, -1.0), (-1.4, -0.6), (2.0, -0.8), (-6.8, -2.4)])
        assert t_pos is not None, "Failed to place Titã Boss on Level 1!"
        print("Placed Titã L1 at:", t_pos, flush=True)

        page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{t_pos[0]}, 1.48, {t_pos[1]}], angle: 0.54, pitch: 0.26, distance: 11.2 }})")
        snap(page, "01_titan_concept_macro.png")

        # Test 3: Boss HP bars (HUD + 3D), Kills NOT Infects, Emerging Weak Zombie -> Infects Civilians
        page.evaluate("() => window.__GAME_DEBUG__.startOutbreak()")
        step_frames(page, 2)

        hp_ui = page.evaluate("""() => {
            const bar = document.getElementById('boss-hp-bar');
            const rect = bar.getBoundingClientRect();
            return {
                hidden: bar.classList.contains('hidden'),
                display: getComputedStyle(bar).display,
                txt: document.getElementById('boss-hp-text')?.textContent || '',
                top: Math.round(rect.top),
                bottom: Math.round(rect.bottom),
            };
        }""")
        print("Boss HP bar on outbreak:", hp_ui, flush=True)
        assert not hp_ui["hidden"] and hp_ui["display"] != "none", f"Boss HP bar not visible! {hp_ui}"

        kill_captured = False
        emerging_seen = False
        emerging_snap_done = False
        minion_born_seen = False
        minion_inf_captured = False
        minimized_captured = False

        # Step at 1x speed first so we capture Boss damage + kill BEFORE minion is born
        for b in range(55):
            step_frames(page, 5)
            st = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            sn = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
            assert st["backwardsShots"] == 0, f"Backwards shot in Test 3! {st}"

            # Check invariant: while NO weak zombie has been born yet, boss kills MUST NOT infect!
            if st["minionsBorn"] == 0 and st["infectedCount"] > 0:
                raise AssertionError(f"Boss infected a human BEFORE any minion was born! state={st}")

            if st["minionsEmerging"] >= 1 and not emerging_seen:
                emerging_seen = True
                birthing_zs = [z for z in sn["zombies"] if z.get("birthing")]
                print(f"  [EMERGE batch {b+1}] minionsEmerging={st['minionsEmerging']} birthingNow={len(birthing_zs)} bossHp={st['bossHp']}/{st['bossMaxHp']} elapsed={st['elapsed']}", flush=True)

            if not kill_captured and st["killedCount"] >= 1 and st["bossHp"] < st["bossMaxHp"]:
                tb_list = [z for z in sn["zombies"] if z["type"] == "titan"]
                if tb_list:
                    tb = tb_list[0]
                    hp_txt_now = page.evaluate("() => document.getElementById('boss-hp-text')?.textContent || ''")
                    print(f"  [KILL snap batch {b+1}] killed={st['killedCount']} inf={st['infectedCount']} minionsBorn={st['minionsBorn']} bossHp={st['bossHp']}/{st['bossMaxHp']} hud='{hp_txt_now}' dom={st['dominationPct']}%", flush=True)
                    cam_ang = tb["yaw"] - 0.65
                    page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{tb['x']:.2f}, 1.55, {tb['z']:.2f}], angle: {cam_ang:.2f}, pitch: 0.34, distance: 12.8 }})")
                    snap(page, "02_boss_hp_and_kill.png")
                    kill_captured = True

                    # Test 4: Minimize combat screen right here while Boss is alive and 3D HP bar is visible!
                    page.evaluate("() => document.getElementById('btn-min-hud').click()")
                    page.wait_for_timeout(120)
                    min_info = page.evaluate("""() => {
                        const hud = document.getElementById('hud');
                        return {
                            hudMinimized: window.__GAME_DEBUG__.getState().hudMinimized,
                            hasClass: hud.classList.contains('hud-minimized'),
                            topDisplay: getComputedStyle(document.querySelector('.hud-top')).display,
                            bossDisplay: getComputedStyle(document.getElementById('boss-hp-bar')).display,
                            dockDisplay: getComputedStyle(document.getElementById('dock-running')).display,
                            camDisplay: getComputedStyle(document.querySelector('.cam-controls')).display,
                            restoreHidden: document.getElementById('btn-restore-hud').classList.contains('hidden'),
                            restoreDisplay: getComputedStyle(document.getElementById('btn-restore-hud')).display,
                            restoreTxt: document.getElementById('restore-dom-pct')?.textContent || '',
                        };
                    }""")
                    print("Minimized HUD check:", min_info, flush=True)
                    assert min_info["hudMinimized"] is True and min_info["hasClass"] is True
                    assert min_info["topDisplay"] == "none" and min_info["bossDisplay"] == "none"
                    assert min_info["dockDisplay"] == "none" and min_info["camDisplay"] == "none"
                    assert not min_info["restoreHidden"] and min_info["restoreDisplay"] != "none"
                    snap(page, "04_minimized_combat_view.png")

                    # Android back restores HUD first
                    back_res = page.evaluate("() => window.__ON_ANDROID_BACK__()")
                    assert back_res is True and page.evaluate("() => window.__GAME_DEBUG__.getState().hudMinimized") is False
                    # Re-minimize and click restore button
                    page.evaluate("() => document.getElementById('btn-min-hud').click()")
                    page.wait_for_timeout(80)
                    page.evaluate("() => document.getElementById('btn-restore-hud').click()")
                    page.wait_for_timeout(80)
                    assert page.evaluate("() => window.__GAME_DEBUG__.getState().hudMinimized") is False
                    minimized_captured = True
                    # Speed up to 2x to reach minion birth & chase quickly
                    page.evaluate("() => document.getElementById('btn-speed').click()")

            # Capture emerging minion right when it's visibly halfway out of the belly!
            if kill_captured and not emerging_snap_done:
                birthing_zs = [z for z in sn["zombies"] if z.get("birthing")]
                if len(birthing_zs) >= 1 and not minion_born_seen:
                    # Advance ~4 frames so the weak zombie slides further forward out of belly!
                    step_frames(page, 4)
                    sn_mid = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
                    b_mid = [z for z in sn_mid["zombies"] if z.get("birthing")]
                    tb = b_mid[0] if b_mid else birthing_zs[0]
                    st_mid = page.evaluate("() => window.__GAME_DEBUG__.getState()")
                    print(f"  [BIRTHING LIVE batch {b+1}] minionsEmerging={st_mid['minionsEmerging']} bossHp={st_mid['bossHp']}/{st_mid['bossMaxHp']} minionsBorn={st_mid['minionsBorn']}", flush=True)
                    cam_ang = tb["yaw"] + 0.58
                    page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{tb['x']:.2f}, 1.25, {tb['z']:.2f}], angle: {cam_ang:.2f}, pitch: 0.28, distance: 10.8 }})")
                    snap(page, "03_minion_emerging_and_chasing.png")
                    emerging_snap_done = True

            if st["minionsBorn"] >= 1 and not minion_born_seen:
                minion_born_seen = True
                print(f"  [MINION BORN batch {b+1}] minionsBorn={st['minionsBorn']} inf={st['infectedCount']} killed={st['killedCount']} elapsed={st['elapsed']}", flush=True)

            if minion_born_seen and st["infectedCount"] >= 1 and not minion_inf_captured:
                minion_inf_captured = True
                print(f"  [MINION INFECTED batch {b+1}] inf={st['infectedCount']} killed={st['killedCount']} minionsBorn={st['minionsBorn']} dom={st['dominationPct']}%", flush=True)
                break

            if minion_born_seen and b >= 28:
                # Avoid burning minutes on SwiftShader if guards killed the weak zombie quickly
                break

            if st["phase"] != "running":
                print(f"  [ENDED early batch {b+1}] phase={st['phase']} st={st}", flush=True)
                break

        # If boss took zero kills yet because guards killed boss or too far away, log state clearly
        st3_end = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        print("Test 3 final state:", {k: st3_end[k] for k in ("phase", "elapsed", "killedCount", "infectedCount", "minionsEmerging", "minionsBorn", "bossAlive", "bossHp", "bossMaxHp", "backwardsShots", "dominationPct")}, flush=True)
        assert kill_captured, f"Expected Boss to take damage AND kill >=1 human without infecting! state={st3_end}"
        assert minimized_captured, "Minimized HUD check did not execute!"
        assert emerging_seen and minion_born_seen, f"Expected weak zombie to emerge and be born from Boss! state={st3_end}"
        assert st3_end["backwardsShots"] == 0

        if not emerging_snap_done:
            sn3 = page.evaluate("() => window.__GAME_DEBUG__.getEntitiesSnapshot()")
            minions = [z for z in sn3["zombies"] if z["type"] == "minion"]
            tb3 = [z for z in sn3["zombies"] if z["type"] == "titan"]
            fx, fz = (minions[0]["x"], minions[0]["z"]) if minions else ((tb3[0]["x"], tb3[0]["z"]) if tb3 else (0.0, 0.0))
            page.evaluate(f"() => window.__GAME_DEBUG__.setCamera({{ target: [{fx:.2f}, 1.0, {fz:.2f}], angle: 0.56, pitch: 0.48, distance: 13.5 }})")
            snap(page, "03_minion_emerging_and_chasing.png")

        # Also verify if boss kills all guards/humans vs timer: assert elapsed > 0 and timer element is MM:SS
        timer_run = page.evaluate("() => document.getElementById('hud-timer')?.textContent || ''")
        print("Running elapsed timer text:", timer_run, flush=True)
        assert ":" in timer_run, f"Expected MM:SS elapsed timer in combat, got '{timer_run}'"

        # Test 5A: Modo Quartéis Level 1 — Fortification visible + spawns guards + NO time limit
        page.evaluate("() => window.__GAME_DEBUG__.setGameMode('barracks')")
        page.evaluate("""() => window.__GAME_DEBUG__.setLevelConfig(0, {
            walker: 2, sprinter: 1, brute: 1, titan: 1,
            guards: 1, healers: 0, civilians: 18, barracksInterval: 8
        })""")
        step_frames(page, 2)
        st5a_0 = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        assert st5a_0["gameMode"] == "barracks" and st5a_0["barracksTotal"] == 1 and st5a_0["barracksActive"] == 1
        b_badge = page.evaluate("() => ({ hidden: document.getElementById('hud-barracks-badge').classList.contains('hidden'), txt: document.getElementById('hud-barracks-badge').textContent })")
        print("Barracks badge L1:", b_badge, flush=True)
        assert not b_badge["hidden"] and "1/1" in b_badge["txt"]

        place_near(page, "titan", 3.8, 6.2, [(0.0, 0.0), (-1.2, -0.6), (1.4, -0.6), (-3.0, -0.6)])
        place_near(page, "brute", -3.8, 5.5, [(0.0, 0.0), (-1.0, 0.0), (1.0, 0.0)])
        place_near(page, "walker", -6.2, -1.2, [(0.0, 0.0), (0.8, 0.4), (-0.8, 0.4)])
        place_near(page, "walker", 2.0, -2.8, [(0.0, 0.0), (1.0, 0.0)])
        place_near(page, "sprinter", -1.2, 5.5, [(0.0, 0.0), (0.8, 0.0)])

        # Frame Quartel FRONT facade (Level 1 building 6 is at (3.8, 9.8), rotY=PI facing -z!)
        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [3.8, 1.4, 8.2], angle: 2.62, pitch: 0.36, distance: 13.8 })")
        page.evaluate("() => window.__GAME_DEBUG__.startOutbreak()")
        step_frames(page, 2)
        overlap_chk = page.evaluate("""() => {
            const p = document.querySelector('.hud-pill').getBoundingClientRect();
            const b = document.getElementById('boss-hp-bar').getBoundingClientRect();
            return { pillBottom: Math.round(p.bottom), bossTop: Math.round(b.top), gap: Math.round(b.top - p.bottom) };
        }""")
        print("Barracks HUD gap check:", overlap_chk, flush=True)
        assert overlap_chk["gap"] >= 4, f"Boss HP bar overlaps QUARTÉIS badge! {overlap_chk}"
        snap(page, "05_barracks_mode_reinforcements.png")

        # Advance at 2x speed until barracksSpawns >= 1
        page.evaluate("() => document.getElementById('btn-speed').click()")
        init_total_h = page.evaluate("() => window.__GAME_DEBUG__.getState().totalHumans")
        for b in range(28):
            step_frames(page, 6)
            st_b = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            assert st_b["backwardsShots"] == 0, f"Backwards shot in Barracks L1! {st_b}"
            if b % 3 == 0 or st_b["barracksSpawns"] >= 1:
                print(f"  [BARRACKS L1 b={b+1}] elapsed={st_b['elapsed']} spawns={st_b['barracksSpawns']} guards={st_b['guardCount']} totalH={st_b['totalHumans']} bAct={st_b['barracksActive']}/{st_b['barracksTotal']} dBldg={st_b['destroyedBuildings']}", flush=True)
            if st_b["barracksSpawns"] >= 1:
                break
            if st_b["phase"] != "running":
                break
        st5a_end = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        assert st5a_end["barracksSpawns"] >= 1, f"Expected barracks to spawn >=1 guard! {st5a_end}"
        assert st5a_end["totalHumans"] > init_total_h, f"Expected totalHumans to grow when guard spawns! init={init_total_h} end={st5a_end}"
        assert st5a_end["phase"] == "running" or st5a_end["phase"] == "victory", f"Unexpected phase: {st5a_end}"

        # Test 5B: Metrópole Central Siege in Modo Quartéis (3 Quartéis, 2 Titãs targeting East & South Quartéis!)
        page.evaluate("""() => window.__GAME_DEBUG__.setLevelConfig(3, {
            walker: 4, sprinter: 3, brute: 2, titan: 2,
            guards: 3, healers: 2, civilians: 54, barracksInterval: 10
        })""")
        step_frames(page, 2)
        st5b_0 = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        assert st5b_0["barracksTotal"] == 3 and st5b_0["barracksActive"] == 3
        assert st5b_0["worldWidth"] == 42 and st5b_0["worldDepth"] == 38

        # Place Titãs close to East Quartel (17.4, -5.8) and South Quartel (6.3, 16.1)
        t_east = place_near(page, "titan", 13.0, -5.8, [(0.0, 0.0), (-0.5, 0.8), (-0.5, -0.8), (0.8, 1.5), (0.0, -1.8)])
        t_south = place_near(page, "titan", 6.3, 11.8, [(0.0, 0.0), (-1.2, 0.0), (1.2, 0.0), (-2.2, -0.2), (2.2, -0.2)])
        assert t_east is not None and t_south is not None, f"Failed to place Titãs near Quartéis: {t_east}, {t_south}"
        place_near(page, "brute", 0.0, -3.5, [(0.0, 0.0), (-2.0, 0.0), (2.0, 0.0)])
        place_near(page, "brute", 12.5, -2.5, [(0.0, 0.0), (0.0, 2.0), (-1.5, 0.0)])
        place_near(page, "sprinter", -3.0, 0.0, [(0.0, 0.0), (0.0, 2.5)])
        place_near(page, "walker", 3.0, 0.0, [(0.0, 0.0), (0.0, -2.5)])

        page.evaluate("() => window.__GAME_DEBUG__.startOutbreak()")
        page.evaluate("() => document.getElementById('btn-speed').click()")
        for b in range(22):
            step_frames(page, 6)
            st_m = page.evaluate("() => window.__GAME_DEBUG__.getState()")
            assert st_m["backwardsShots"] == 0, f"Backwards shot in Metrópole Barracks! {st_m}"
            if b % 3 == 0 or st_m["barracksActive"] < 3:
                print(f"  [METR BARRACKS b={b+1}] elapsed={st_m['elapsed']} bAct={st_m['barracksActive']}/3 spawns={st_m['barracksSpawns']} dCount={st_m['destroyedCount']} dBldg={st_m['destroyedBuildings']} killed={st_m['killedCount']} inf={st_m['infectedCount']} role={st_m['titanTargetRole']}", flush=True)
            if (st_m["barracksActive"] < 3 or st_m["destroyedBuildings"] >= 1) and b >= 5:
                break
            if st_m["phase"] != "running":
                break

        st5b_end = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        assert st5b_end["titanImpacts"] >= 1, f"Expected titanImpacts >= 1 in Metrópole Barracks! {st5b_end}"
        assert st5b_end["backwardsShots"] == 0
        check_hud_fit(page, "metropole barracks 412x915")

        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [11.5, 1.0, 1.5], angle: 0.62, pitch: 0.62, distance: 31.0 })")
        snap(page, "06_metropole_barracks_siege.png")

        # Clean restart verification
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(3)")
        step_frames(page, 2)
        st_reset = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        print("Restart check:", {k: st_reset[k] for k in ("barracksActive", "barracksTotal", "destroyedCount", "destroyedBuildings", "killedCount", "minionsBorn", "phase")}, flush=True)
        assert st_reset["barracksActive"] == st_reset["barracksTotal"] == 3
        assert st_reset["destroyedCount"] == 0 and st_reset["destroyedBuildings"] == 0

        browser.close()

    print(f"Console errors ({len(console_errors)}): {console_errors}", flush=True)
    print(f"Console warnings ({len(console_warns)}): {console_warns}", flush=True)
    print(f"Page errors ({len(page_errors)}): {page_errors}", flush=True)
    assert len(console_errors) == 0, f"Console errors found: {console_errors}"
    assert len(console_warns) == 0, f"Console warnings found: {console_warns}"
    assert len(page_errors) == 0, f"Page errors found: {page_errors}"
    print("ALL v2.6 VERIFICATION CHECKS PASSED!", flush=True)


if __name__ == "__main__":
    main()
