"""The website's phone pictures (site/shots/add-*.png are cut from these), taken by android_test.sh at its
end: "Add to thinky" in another app's text menu, today's journal as a home-screen widget, the share card
and the Add note tile's card, all on made-up notes, on a bigger screen than the checks use. Nothing here
can fail the test: what couldn't be taken is only said. Usage: android_site_shots.py <package> <out folder> <today's journal file>"""
import functools, html, http.server, os, re, subprocess, sys, tempfile, threading, time

PKG, OUT, TODAY = sys.argv[1:4]
W, H = 720, 1440  # (2 pixels to a dp: 360 dp wide, an ordinary phone)
LINK = "https://kitchenweekly.org/how-bread-rises"
WORDS = "Dough needs warm air before it rises"
PAGE = f"""<!doctype html><meta name=viewport content="width=device-width"><title>How Bread Rises</title>
<style>body{{font:19px/1.6 serif;margin:28px 24px;color:#222}}h1{{font-size:30px;line-height:1.2}}p{{margin:0 0 18px}}</style>
<h1>How Bread Rises</h1><p>Good bread is mostly waiting. The yeast does the work, and it asks for very little.</p>
<p>{WORDS}.</p><p>Cover the bowl, leave it near the oven, and come back when it has doubled.</p>
<p>A cold night in the fridge works too. It takes longer and tastes better.</p>"""
JOURNAL = """- Reading [[How Bread Rises]] #baking
- Dough needs warm air before it rises
- TODO Buy rye flour
- DONE Call the library about the reading group
- Saturday lunch with [[Rosa]]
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
    sh("uiautomator dump /sdcard/site.xml")
    out = []
    for n in re.findall(r"<node [^>]*>", sh("cat /sdcard/site.xml")):
        b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n)
        words = [html.unescape(w) for w in re.findall(r' (?:text|content-desc)="([^"]+)"', n)]
        if words and b:
            out.append((" ".join(words), tuple(map(int, b.groups()))))
    return out


def find(what, last=False, tries=3):
    """Where `what` is on the screen (looked for a few times: a page's words reach the list late), or None."""
    seen = []
    for _ in range(tries):
        seen = nodes()
        hits = [b for w, b in seen if what.lower() in w.lower() and b[2] > b[0] and b[3] > b[1]]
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
    print(sh("am start -W -a android.intent.action.VIEW -d http://localhost:8099/bread.html"))
    time.sleep(8)
    shot("text-page")
    b = find(WORDS)
    if not b:
        return
    # (a word of the sentence, held: Android selects it and its menu comes up; then its right handle dragged to
    # the sentence's end. The menu isn't in uiautomator's list, so its ⋮ is pressed where this screen has it.)
    x, y = b[0] + 100, b[1] + (b[3] - b[1]) // 4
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
        sh(f"input swipe {W // 2} {H * 4 // 5} {W // 2} {H // 5} 300")
        time.sleep(3)
        icon = find("thinky")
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
    # its picture is above its name: held, then dragged up on to the home screen
    sh(f"input draganddrop {(b[0] + b[2]) // 2} {b[1] - 90} {W // 2} {H * 2 // 5} 2500")
    time.sleep(6)
    sh(f"input tap {W * 3 // 4} {H * 7 // 10}")  # (an empty spot: the resize handles go)
    time.sleep(2)
    shot("widget")


def cards():
    print(sh(f"am start -n {PKG}/.QuickCaptureActivity -a android.intent.action.SEND -t text/plain "
             f"--es android.intent.extra.SUBJECT 'How Bread Rises' --es android.intent.extra.TEXT '{LINK}'"))
    time.sleep(5)
    shot("share")
    sh("input keyevent KEYCODE_BACK")
    sh("input keyevent KEYCODE_BACK")
    sh("input keyevent KEYCODE_HOME")
    time.sleep(1)
    sh("cmd statusbar expand-settings")
    time.sleep(3)
    b = find("Add note", last=True)
    if not b:
        return
    press(b)
    time.sleep(4)
    shot("tile")
    sh("input keyevent KEYCODE_BACK")
    sh("input keyevent KEYCODE_BACK")


sh(f"wm size {W}x{H}")
sh("wm density 320")
sh("settings put system font_scale 1.0")
time.sleep(5)
for take in (widget, text_menu, cards):
    try:
        take()
    except Exception as e:  # (a picture only: the checks are done)
        print(f"{take.__name__}: {e!r}")
sh("wm size reset")
sh("wm density reset")
