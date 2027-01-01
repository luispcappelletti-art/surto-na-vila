import os
import sys
from playwright.sync_api import sync_playwright

DIST_URL = "file:///home/antigravity/surto-na-vila/dist/index.html"
OUT_DIR = "/home/antigravity/surto-na-vila/screenshots_v2"
os.makedirs(OUT_DIR, exist_ok=True)

def step_frames(page, count=3):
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

        print("Loading v2.0 game...", flush=True)
        page.goto(DIST_URL, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_function("() => !!window.__GAME_DEBUG__", timeout=25000)
        step_frames(page, 4)

        # 1. Title screen over live sunlit 3D diorama
        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [0.0, 0.0, 0.2], angle: 0.50, pitch: 0.68, distance: 46 })")
        snap(page, "01_title.png")

        # 2. Level 1 active outbreak diorama
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(0)")
        page.evaluate("() => window.__GAME_DEBUG__.placeZombie('walker', -6.2, -0.8)")
        page.evaluate("() => window.__GAME_DEBUG__.placeZombie('sprinter', 2.4, 2.2)")
        page.evaluate("() => window.__GAME_DEBUG__.placeZombie('walker', 6.4, 5.2)")
        page.evaluate("() => window.__GAME_DEBUG__.startOutbreak()")
        step_frames(page, 18)
        st = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        print("Level 1 mid-outbreak state:", st, flush=True)
        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [0.0, 0.0, 0.0], angle: 0.48, pitch: 0.72, distance: 44 })")
        snap(page, "03_level1_campinho_diorama.png")

        # 3. HERO CHARACTERS MACRO close-up (auditing face, eyes, jaw, joints, clothing, shoes & pitch!)
        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [-5.8, 0.55, -1.0], angle: 0.22, pitch: 0.30, distance: 6.2 })")
        snap(page, "02_hero_characters_macro.png")

        # 4. ARCHITECTURE MACRO close-up (PADARIA, clearcoat car, foliage trees, woven goal net, cobble normals!)
        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [-4.0, 0.9, -4.4], angle: 0.28, pitch: 0.44, distance: 13.5 })")
        snap(page, "04_level1_architecture_macro.png")

        # 5. Level 2 twilight rainy diorama (rain streaks, wet puddles, guard flashlights)
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(1)")
        page.evaluate("() => window.__GAME_DEBUG__.placeZombie('brute', -2.6, 4.2)")
        page.evaluate("() => window.__GAME_DEBUG__.placeZombie('sprinter', 4.6, -6.2)")
        step_frames(page, 8)
        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [0, 0, 0], angle: 0.56, pitch: 0.70, distance: 45 })")
        snap(page, "05_level2_rainy_twilight.png")

        # 6. Level 2 PUDDLES & BRUTAMONTES MACRO close-up
        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [-2.6, 0.7, 3.6], angle: 0.42, pitch: 0.36, distance: 8.8 })")
        snap(page, "06_level2_puddles_macro.png")

        # 7. Level 3 moonlit harbor diorama (rotating lighthouse beam, shimmering water, boats, bridges)
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(2)")
        page.evaluate("() => window.__GAME_DEBUG__.placeZombie('brute', -5.8, -3.2)")
        page.evaluate("() => window.__GAME_DEBUG__.placeZombie('sprinter', 5.4, 3.8)")
        step_frames(page, 6)
        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [1.0, 1.0, -0.5], angle: 0.40, pitch: 0.62, distance: 48 })")
        snap(page, "07_level3_moonlit_harbor.png")

        # 8. Level 3 HARBOR BOAT & CLOCK TOWER BELL MACRO close-up
        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [3.2, 1.8, -1.2], angle: 0.36, pitch: 0.36, distance: 14.5 })")
        snap(page, "08_level3_harbor_macro.png")

        # 9. Landscape mode check (915x412)
        page.set_viewport_size({"width": 915, "height": 412})
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(0)")
        page.evaluate("() => window.__GAME_DEBUG__.placeZombie('walker', -6.2, -0.8)")
        page.evaluate("() => window.__GAME_DEBUG__.placeZombie('sprinter', 2.4, 2.2)")
        step_frames(page, 3)
        page.evaluate("() => window.__GAME_DEBUG__.setCamera({ target: [0, 0, 0], angle: 0.52, pitch: 0.68, distance: 31 })")
        snap(page, "09_landscape.png")

        # Functional infection check
        page.evaluate("() => window.__GAME_DEBUG__.startLevel(0)")
        page.evaluate("""() => {
            window.__GAME_DEBUG__.placeZombie('walker', -6.6, -1.4);
            window.__GAME_DEBUG__.placeZombie('sprinter', 2.2, 1.8);
            window.__GAME_DEBUG__.placeZombie('walker', 4.6, 5.2);
            window.__GAME_DEBUG__.startOutbreak();
        }""")
        step_frames(page, 40)
        st_final = page.evaluate("() => window.__GAME_DEBUG__.getState()")
        print("Functional infection check state:", st_final, flush=True)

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
