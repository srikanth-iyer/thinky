"""Sends a released Google Play bundle (thinky-play.aab) to a test track on Google Play, so a new build
reaches the closed test with no uploading by hand (he asked, Dec 17, 2026). The `stores` workflow
(.github/workflows/stores.yml, its `play` job) runs it after each release, and by hand for any release:

  play_store.py upload BUNDLE.aab "Build N · version X"
      The title is the GitHub release's ("Build N · version X"): its version gives the bundle's
      versionCode (ci_version.py's rule, major * 1,000,000 + minor * 1,000 + patch) and it becomes the
      release's name on Play. Uses the Google Play Developer API v3, in one "edit":
        1. open an edit; read the track and the bundles Play already has
        2. the track already has this versionCode → nothing to do (most re-runs)
           Play has a higher versionCode → nothing to do (a newer build is already there)
           Play has this bundle but not on the track → only put it on the track
           otherwise → upload the bundle (Play checks it is signed with the upload key)
        3. the track's release = this versionCode, status "completed" (on a closed test: to the testers
           once Play's review passes), named after the GitHub release
        4. commit the edit (an edit that isn't committed changes nothing on Play)
      Needs PLAY_TRACK (the track's name: "alpha" is Play's own Closed testing track; a closed track you
      made has its own name) and the Google sign-in that the Chrome step uses: GCP_WIF_PROVIDER,
      GCP_SERVICE_ACCOUNT (Workload Identity Federation, no stored key). The service account must be
      invited in Play Console (Users and permissions) with release rights for this app, and the Google
      Play Android Developer API turned on in its Google Cloud project.

PLAY_TRACK missing = not switched on yet: skipped with a note, never a failure (so nothing reaches the
testers before he sets it). Every other problem fails the step with Google's own words; the app's
release is unaffected (a separate workflow). Nothing secret is ever printed.
Tested by scripts/play_store_test.py (no network); CI's `test` job and pr.yml run it."""
import json, os, re, sys, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))  # this script's folder (scripts/)
sys.path.insert(0, HERE)  # so extension_store.py next to it can be imported
from extension_store import as_json, fail, google_token, http, note  # one way to talk to Google, one sign-in

PACKAGE = "com.srikanth.leanoutliner"  # the app's package name on Play (CLAUDE.md "Android extras")
API = f"https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{PACKAGE}/edits"  # edits
UPLOAD = f"https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/{PACKAGE}/edits"  # uploads
SCOPE = "https://www.googleapis.com/auth/androidpublisher"  # the one right the Google token gets
WHO = "Google Play"  # how the error lines name this store


def version_code(title):
    """The versionCode from a release title "Build N · version X.Y.Z" (ci_version.py's rule), or None."""
    m = re.search(r"version (\d+)\.(\d+)\.(\d+)\s*$", title.strip())  # the version at the title's end
    if not m:
        return None  # not a release title
    major, minor, patch = (int(x) for x in m.groups())  # its three numbers
    return major * 1_000_000 + minor * 1_000 + patch  # the same number the build stamped in


def track_codes(track):
    """The versionCodes the track's testers get: its releases that are out ("completed") or rolling out
    ("inProgress"), as numbers. A draft or halted release doesn't count (it still needs sending)."""
    return {int(c) for r in track.get("releases") or [] if r.get("status") in ("completed", "inProgress")
            for c in r.get("versionCodes") or []}


def upload(bundle, title, env=os.environ, http=http):
    """Send the bundle to the track (see the top). Returns what happened, in a word."""
    track_name = env.get("PLAY_TRACK", "").strip()  # the on-switch: no track named = not switched on
    need = ["PLAY_TRACK", "GCP_WIF_PROVIDER", "GCP_SERVICE_ACCOUNT"]
    if not all(env.get(k, "").strip() for k in need):
        note(WHO, "Not set up yet (" + ", ".join(k for k in need if not env.get(k, "").strip()) + " missing in the `stores` environment): skipped.")
        return "not set up"
    code = version_code(title)  # what this bundle's versionCode is
    if code is None:
        fail(f"{WHO}: \"{title}\" isn't a release title (\"Build N · version X.Y.Z\"); not sent.")
    token = google_token(env, http, SCOPE, WHO)  # a 10-minute token for Google Play only
    auth = {"Authorization": "Bearer " + token}
    js = dict(auth, **{"Content-Type": "application/json"})  # for requests with a JSON body
    # 1. open an edit (Play's draft of changes) and read what is there
    status, _, text = http("POST", API, js, b"{}")
    edit = as_json(text).get("id")  # the edit's id
    if status != 200 or not edit:
        hint = " (is the service account invited in Play Console with release rights for thinky, and the Google Play Android Developer API turned on?)" if status in (401, 403) else ""
        fail(f"{WHO}: couldn't open an edit (HTTP {status}){hint}: {text[:500]}")
    e = API + "/" + urllib.parse.quote(edit, safe="")  # this edit's address

    def give_up(what):
        """Throw the edit away (nothing changes on Play) and say why."""
        http("DELETE", e, auth)
        note(WHO, what)

    status, _, text = http("GET", e + "/tracks", auth)
    if status != 200:
        fail(f"{WHO}: couldn't read the tracks (HTTP {status}): {text[:500]}")
    tracks = {t.get("track"): t for t in as_json(text).get("tracks") or []}  # track name → track
    if track_name not in tracks:
        http("DELETE", e, auth)
        fail(f"{WHO}: there's no track \"{track_name}\" (PLAY_TRACK). The tracks are: {', '.join(sorted(t for t in tracks if t)) or 'none'}.")
    if code in track_codes(tracks[track_name]):
        give_up(f"The \"{track_name}\" track already has versionCode {code} ({title}): nothing to send.")
        return "has it"
    status, _, text = http("GET", e + "/bundles", auth)
    if status != 200:
        fail(f"{WHO}: couldn't read the bundles (HTTP {status}): {text[:500]}")
    have = {int(b["versionCode"]) for b in as_json(text).get("bundles") or [] if "versionCode" in b}  # every bundle Play has
    if have and max(have) > code:
        give_up(f"Play already has versionCode {max(have)}, higher than this bundle's {code} ({title}): nothing sent.")
        return "newer there"
    # 2. upload, unless Play already has this very bundle (sent by hand, or a run that stopped half way)
    if code not in have:
        with open(bundle, "rb") as f:
            data = f.read()  # the signed bundle
        status, _, text = http("POST", UPLOAD + "/" + urllib.parse.quote(edit, safe="") + "/bundles?uploadType=media",
                               dict(auth, **{"Content-Type": "application/octet-stream"}), data)
        got = as_json(text).get("versionCode")  # what Play read from the bundle
        if status != 200 or got is None:
            fail(f"{WHO}: the bundle wasn't taken (HTTP {status}): {text[:500]}")
        if int(got) != code:  # the title and the bundle disagree: don't put the wrong build on the track
            http("DELETE", e, auth)
            fail(f"{WHO}: the bundle's versionCode is {got}, but \"{title}\" says {code}; not put on the track.")
    # 3. the track's release: this build, to everyone on the track
    body = {"track": track_name, "releases": [{"name": title, "versionCodes": [str(code)], "status": "completed"}]}
    status, _, text = http("PUT", e + "/tracks/" + urllib.parse.quote(track_name, safe=""), js, json.dumps(body).encode("utf-8"))
    if status != 200:
        fail(f"{WHO}: the \"{track_name}\" track didn't take versionCode {code} (HTTP {status}): {text[:500]}")
    # 4. commit: only now does anything change on Play
    status, _, text = http("POST", e + ":commit", js, b"{}")
    if status != 200:
        fail(f"{WHO}: the edit wasn't committed (HTTP {status}): {text[:500]}")
    note(WHO, f"{title} (versionCode {code}) is on the \"{track_name}\" track; the testers get it once Play's review passes.")
    return "sent"


if __name__ == "__main__":  # run as a program
    a = sys.argv[1:]  # what it was asked to do
    if a[:1] == ["upload"] and len(a) == 3:
        upload(a[1], a[2])
    else:
        sys.exit(__doc__)  # anything else: how to use it, and a failure
