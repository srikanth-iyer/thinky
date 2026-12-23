"""The website's phone pictures (site/shots/add-*.png are cut from these), taken by android_test.sh at its
end: "Add to thinky" in another app's text menu, today's journal as a home-screen widget, the share card
and the Add note tile's card, all on made-up notes, on a bigger screen than the checks use. Nothing here
can fail the test: what couldn't be taken is only said. Usage: android_site_shots.py <package> <out folder> <today's journal file>
The home-screen ones (the widget, the tile's card) are nicer on Google's own home screen, on a phone with nothing
else done to it: android_site_shots.py home <folder with the apk> <out folder> <wallpaper .jpg>
(android-test.yml, "[site-pictures]")."""
import functools, glob, html, http.server, os, re, struct, subprocess, sys, tempfile, threading, time

HOME = sys.argv[1] == "home"
if HOME:
    APK, OUT, WALLPAPER = sys.argv[2:5]
    PKG, TODAY = "", ""  # (known once it is installed: home())
    W, H = 1080, 2400  # (a Pixel's own screen)
else:
    PKG, OUT, TODAY = sys.argv[1:4]
    W, H = 720, 1440  # (2 pixels to a dp: 360 dp wide, an ordinary phone)
LINK = "https://kitchenweekly.org/how-bread-rises"
WORDS = "Dough needs warm air before it rises"
PAGE = f"""<!doctype html><meta name=viewport content="width=device-width"><title>How Bread Rises</title>
<style>body{{font:19px/1.6 serif;margin:28px 24px;color:#222}}h1{{font-size:30px;line-height:1.2}}p{{margin:0 0 18px}}</style>
<h1>How Bread Rises</h1><p>Good bread is mostly waiting. The yeast does the work, and it asks for very little.</p>
<p><span style="user-select:all">{WORDS}.</span></p><p>Cover the bowl, leave it near the oven, and come back when it has doubled.</p>
<p>A cold night in the fridge works too. It takes longer and tastes better.</p>"""
JOURNAL = """- Reading [[How Bread Rises]] #baking
- Dough needs warm air before it rises
- TODO Buy rye flour
- DONE Call the library about the reading group
- Saturday lunch with [[Rosa]]
"""
# (two passages kept from that article already: the share card lists them)
KEPT = f"""source:: [How Bread Rises · Kitchen Weekly]({LINK})

- [[October 29th, 2026]]
\t- {WORDS}. [↗]({LINK}/#:~:text=Dough)
\t- The second passage worth keeping.
"""


def adb(*a, out=False):
    r = subprocess.run(["adb", *a], capture_output=True, timeout=60)
    return r.stdout if out else r.stdout.decode(errors="replace").strip()


def sh(cmd):
    return adb("shell", cmd)


def shot(name):
    with open(f"{OUT}/site-{name}.png", "wb") as f:
        f.write(adb("exec-out", "screencap", "-p", out=True))
    print("screenshot site-" + name)


def push(text, to):
    with tempfile.NamedTemporaryFile("w", delete=False, encoding="utf-8") as f:
        f.write(text)
    adb("push", f.name, to)


def nodes():
    """What is on the screen: [(words, (left, top, right, bottom))]."""
    sh(f"uiautomator dump {'--windows ' if HOME else ''}/sdcard/site.xml")  # (every window: menus have their own)
    out = []
    for n in re.findall(r"<node [^>]*>", sh("cat /sdcard/site.xml")):
        b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n)
        words = [html.unescape(w) for w in re.findall(r' (?:text|content-desc)="([^"]+)"', n)]
        if words and b:
            out.append((" ".join(words), tuple(map(int, b.groups()))))
    return out


def find(what, last=False, tries=3, exact=False):
    """Where `what` is on the screen (looked for a few times: a page's words reach the list late), or None."""
    seen = []
    for _ in range(tries):
        seen = nodes()
        hits = [b for w, b in seen if (what.lower() == w.lower() if exact else what.lower() in w.lower()) and b[2] > b[0] and b[3] > b[1]]
        if hits:
            return hits[-1] if last else hits[0]
        time.sleep(1.5)
    print(f"not on the screen: {what}; there is: {[w for w, _ in seen][:40]}")
    return None


def press(b, hold=False):
    x, y = (b[0] + b[2]) // 2, (b[1] + b[3]) // 2
    sh(f"input swipe {x} {y} {x} {y} 1200" if hold else f"input tap {x} {y}")


def text_menu():
    folder = tempfile.mkdtemp()
    with open(os.path.join(folder, "bread.html"), "w") as f:
        f.write(PAGE)
    serve = functools.partial(http.server.SimpleHTTPRequestHandler, directory=folder)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 8099), serve)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    adb("reverse", "tcp:8099", "tcp:8099")
    if HOME:  # (Chrome without its welcome pages)
        sh("echo 'chrome --disable-fre --no-first-run --no-default-browser-check' > /data/local/tmp/chrome-command-line; "
           "chmod 644 /data/local/tmp/chrome-command-line; am set-debug-app --persistent com.android.chrome; "
           "pm grant com.android.chrome android.permission.POST_NOTIFICATIONS")
    print(sh("am start -W -a android.intent.action.VIEW -d http://localhost:8099/bread.html"))
    time.sleep(8)
    shot("text-page")
    b = find(WORDS)
    if not b:
        return
    # (a word of the sentence, held: Android selects it and its menu comes up; then its right handle dragged to
    # the sentence's end. The menu isn't in uiautomator's list, so its ⋮ is pressed where this screen has it.)
    x, y = b[0] + 100, b[1] + (b[3] - b[1]) // 4
    if HOME:  # (one press takes the whole sentence here, and the menu is in the list)
        sh(f"input swipe {x} {y} {x} {y} 1200")
        time.sleep(3)
        shot("text-menu")
        more = None if find("Add to thinky", tries=1) else find("More options", last=True, tries=1)
        if more:
            press(more)
            time.sleep(2)
        shot("text-menu-more")
        server.shutdown()
        return
    for name in ("word", "sentence"):
        sh(f"input swipe {x} {y} {x} {y} 1200")
        time.sleep(2)
        if name == "sentence":
            sh("input swipe 188 664 200 725 900")
            time.sleep(2)
        shot("text-menu-" + name)
        sh("input tap 469 516")
        time.sleep(1.5)
        shot(f"text-menu-{name}-more")
        sh(f"input tap {W // 2} {H * 9 // 10}")
        time.sleep(1.5)
    server.shutdown()


def widget():
    push(JOURNAL, TODAY)
    sh("input keyevent KEYCODE_HOME")
    time.sleep(2)
    icon = find("thinky")
    if not icon:  # (the list of all apps)
        sh("input keyevent 284" if HOME else f"input swipe {W // 2} {H * 4 // 5} {W // 2} {H // 5} 300")
        time.sleep(3)
        icon = find("thinky")
    if not icon and HOME:  # (or its key did nothing, or thinky is further down)
        for _ in range(2):
            sh(f"input swipe {W // 2} {H * 3 // 4} {W // 2} {H // 6} 600")
            time.sleep(3)
            shot("all-apps")
            icon = icon or find("thinky", tries=1)
    if not icon:
        return
    press(icon, hold=True)
    time.sleep(2)
    shot("icon-menu")
    b = find("Widgets", last=True)
    if not b:
        return
    press(b)
    time.sleep(3)
    shot("widget-list")
    b = find("Today's journal", tries=1)
    for _ in range(3):  # (the list has the one-tap + first)
        if b and b[3] < H - 40:
            break
        sh(f"input swipe {W // 2} {H * 8 // 10} {W // 2} {H * 5 // 10} 500")
        time.sleep(2)
        b = find("Today's journal", tries=1)
    shot("widget-list-2")
    if not b:
        return
    # its picture is above its name (one with it in Google's list): held, then dragged up on to the home screen
    y = (b[1] + b[3]) // 2 if HOME else b[1] - 90
    sh(f"input draganddrop {(b[0] + b[2]) // 2} {y} {W // 2} {H * 4 // 10} 2500")
    time.sleep(6)
    if HOME and find("4 × 3", tries=1):  # (still in the list, where a tap on the picture shows an Add button)
        shot("widget-not-dropped")
        b = find("Today's journal", tries=1)
        if b:
            press(b)
            time.sleep(2)
            shot("widget-add")
            b = find("Add", last=True, exact=True)
            if b:
                press(b)
                time.sleep(3)
        sh("input keyevent KEYCODE_HOME")
        time.sleep(3)
    sh(f"input tap {W * 3 // 4} {H * 115 // 1000 if HOME else H * 7 // 10}")  # (an empty spot: the resize handles go)
    time.sleep(2)
    shot("widget")


def share():
    print(sh(f"am start -n {PKG}/.QuickCaptureActivity -a android.intent.action.SEND -t text/plain "
             f"--es android.intent.extra.SUBJECT 'How Bread Rises' --es android.intent.extra.TEXT '{LINK}'"))
    time.sleep(5)
    shot("share")
    sh("input keyevent KEYCODE_BACK")
    sh("input keyevent KEYCODE_BACK")


def tile():
    sh("input keyevent KEYCODE_HOME")
    time.sleep(1)
    sh("cmd statusbar expand-settings")
    time.sleep(3)
    b = find("Add note", last=True)
    if not b and HOME:  # (not among the tiles shown: the same card, as the tile opens it)
        sh("cmd statusbar collapse")
        time.sleep(2)
        print(sh(f"am start -n {PKG}/.QuickCaptureActivity"))
    elif not b:
        return
    else:
        press(b)
    time.sleep(4)
    shot("tile")
    sh("input keyevent KEYCODE_BACK")
    sh("input keyevent KEYCODE_BACK")


def top_colour():
    """The colour near the screen's top edge, from the picture's raw bytes (its size and format come first)."""
    raw = adb("exec-out", "screencap", out=True)
    w = struct.unpack("<I", raw[:4])[0]
    at = 16 + (180 * w + w // 2) * 4
    return tuple(raw[at:at + 3])


def wallpaper():
    """Our own picture behind the icons: put where Android keeps it (a test phone lets us be root), then
    Android's screens started again. The colour at the top says whether it took."""
    print("before:", top_colour(), adb("root"))
    time.sleep(3)
    adb("wait-for-device")
    d = "/data/system/users/0"
    for name in ("wallpaper_orig", "wallpaper", "wallpaper_lock_orig", "wallpaper_lock"):
        adb("push", WALLPAPER, f"{d}/{name}")
        sh(f"chown system:system {d}/{name}; chmod 600 {d}/{name}; restorecon {d}/{name}")
    print(sh(f"rm -f {d}/wallpaper_info.xml; ls -lZ {d} | grep -i wallp; stop; start"))
    time.sleep(20)
    for _ in range(40):
        if sh("getprop sys.boot_completed") == "1" and "nexuslauncher" in sh("dumpsys window | grep mCurrentFocus").lower():
            break
        sh("input keyevent KEYCODE_WAKEUP; wm dismiss-keyguard; input keyevent KEYCODE_HOME")
        time.sleep(3)
    time.sleep(8)
    print("after:", top_colour(), sh("dumpsys window | grep mCurrentFocus"))
    shot("home")


def home():
    """Installs the app, opens the made-up notes in it, and takes the pictures on the phone's own home screen."""
    global PKG, TODAY
    print(adb("install", "-r", sorted(glob.glob(APK + "/*.apk"))[0]))
    PKG = next(p[8:] for p in sh("pm list packages").split() if "leanoutliner" in p)
    today = subprocess.run([sys.executable, "scripts/make_test_vault.py", "/tmp/vault"], capture_output=True, text=True).stdout.strip()
    config = "/tmp/vault/logseq/config.edn"
    c = open(config).read().rstrip().rstrip("}") if os.path.exists(config) else "{"
    with open(config, "w") as f:
        f.write(c + "\n :quick-capture-options {:insert-today? true}}\n")
    adb("push", "/tmp/vault", "/sdcard/")
    TODAY = f"/sdcard/vault/Diary/{today}.md"
    push(KEPT, "/sdcard/vault/pages/How Bread Rises.md")
    sh("settings put global development_settings_enabled 1")
    sh(f"appops set --uid {PKG} MANAGE_EXTERNAL_STORAGE allow")
    wallpaper()
    print(sh(f"am start -W -n {PKG}/.MainActivity"))
    time.sleep(12)
    pid = sh(f"pidof {PKG}").split()[0]
    adb("forward", "tcp:9222", f"localabstract:webview_devtools_remote_{pid}")
    js = """(async () => { const s = (ms) => new Promise((r) => setTimeout(r, ms));
      document.querySelector('[data-w=open]')?.click(); await s(1500);
      [...document.querySelectorAll('.picker li button')].find((x) => x.textContent.trim().startsWith('vault'))?.click(); await s(1000);
      document.querySelector('.picker [data-use]')?.click(); await s(4000); return document.querySelector('.sheet .page-title')?.textContent; })()"""
    r = subprocess.run(["node", "scripts/android_cdp.mjs", "eval", js], capture_output=True, text=True, timeout=120)
    print("opened:", r.stdout.strip(), r.stderr[-300:])
    shot("app")


if HOME:
    takes = (home, widget, tile, text_menu, share)
else:
    takes = (widget, text_menu, share, tile)
    sh(f"wm size {W}x{H}")
    sh("wm density 320")
sh("settings put system font_scale 1.0")
time.sleep(5)
for take in takes:
    try:
        take()
    except Exception as e:  # (a picture only: the checks are done)
        print(f"{take.__name__}: {e!r}")
if not HOME:
    sh("wm size reset")
    sh("wm density reset")
