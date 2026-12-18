"""Tests for scripts/play_store.py (sending the released Play bundle to a Google Play test track), with a
stand-in Google that answers from a script instead of the network. Nothing leaves this computer.
Run: python3 scripts/play_store_test.py (CI's `test` job and pr.yml run it)."""
import io, json, os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))  # scripts/
sys.path.insert(0, HERE)  # so the script can be imported
import play_store as ps

failed = 0  # how many checks failed


def check(what, ok):
    global failed
    print(("PASS " if ok else "FAIL ") + what)
    failed += 0 if ok else 1


def run(fn, *a, **k):
    """(did it stop with a failure, what it returned, what it printed) for fn(*a, **k)."""
    out, old = io.StringIO(), sys.stdout
    sys.stdout = out
    try:
        return False, fn(*a, **k), out.getvalue()
    except SystemExit as e:
        return e.code == 1, None, out.getvalue()
    finally:
        sys.stdout = old


def quiet(fn, *a, **k):
    """(what fn returned, what it printed)."""
    _, r, said = run(fn, *a, **k)
    return r, said


def stops(fn, *a, **k):
    """(did it stop with a failure, what it printed)."""
    stopped, _, said = run(fn, *a, **k)
    return stopped, said


def ok(obj, status=200):
    """A JSON answer."""
    return status, {}, json.dumps(obj)


class Store:
    """A stand-in for the network (as in extension_store_test.py): answers each request with the first
    rule whose (method, address part) matches, in order. Every request is kept in `calls`."""
    def __init__(self, rules):
        self.rules, self.calls = rules, []

    def __call__(self, method, url, headers=None, body=None):
        self.calls.append((method, url, headers or {}, body))
        for m, part, answer in self.rules:
            if m == method and part in url:
                return answer
        raise AssertionError(f"nothing expected {method} {url}")


TITLE = "Build 65 · version 0.6.14"  # a release title
CODE = 6014  # its versionCode (0 * 1,000,000 + 6 * 1,000 + 14)
ENV = {"PLAY_TRACK": "alpha",
       "GCP_WIF_PROVIDER": "projects/123/locations/global/workloadIdentityPools/gh/providers/thinky",
       "GCP_SERVICE_ACCOUNT": "stores@proj.iam.gserviceaccount.com",
       "ACTIONS_ID_TOKEN_REQUEST_URL": "https://token.actions.example/x?api-version=2", "ACTIONS_ID_TOKEN_REQUEST_TOKEN": "ghreq"}
bundle = os.path.join(tempfile.mkdtemp(), "thinky-play.aab")  # a stand-in bundle
with open(bundle, "wb") as f:
    f.write(b"PK-bundle-bytes")


def play(tracks=None, bundles=None, upload=None, put=None, commit=None, edit=None):
    """A stand-in Google: sign-in, then Play's edits API."""
    return Store([
        ("GET", "token.actions.example", ok({"value": "github-jwt"})),
        ("POST", "sts.googleapis.com", ok({"access_token": "federated"})),
        ("POST", "iamcredentials.googleapis.com", ok({"accessToken": "play-token", "expireTime": "x"})),
        ("POST", "/upload/", upload or ok({"versionCode": CODE, "sha256": "ab"})),
        ("POST", ":commit", commit or ok({"id": "e1"})),
        ("POST", "/edits", edit or ok({"id": "e1", "expiryTimeSeconds": "9"})),
        ("GET", "/tracks", tracks or ok({"tracks": [{"track": "alpha", "releases": [{"versionCodes": ["6007"], "status": "completed"}]},
                                                     {"track": "internal", "releases": []}]})),
        ("GET", "/bundles", bundles or ok({"bundles": [{"versionCode": 6007}]})),
        ("PUT", "/tracks/", put or ok({"track": "alpha"})),
        ("DELETE", "/edits/", (204, {}, "")),
    ])


def kinds(s):
    """The requests made after the sign-in, as "METHOD last-part"."""
    return [c[0] + " " + c[1].split("/edits")[-1].split("?")[0] for c in s.calls[3:]]


# ---- the versionCode from the title
check("versionCode: ci_version.py's rule", ps.version_code(TITLE) == 6014 and ps.version_code("Build 9 · version 1.2.3") == 1_002_003)
check("versionCode: not a release title → None", ps.version_code("Build 65") is None and ps.version_code("version 0.6") is None)

# ---- not switched on
s = Store([])
r, said = quiet(ps.upload, bundle, TITLE, env={k: v for k, v in ENV.items() if k != "PLAY_TRACK"}, http=s)
check("no PLAY_TRACK: skipped, nothing asked, says what's missing", r == "not set up" and s.calls == [] and "PLAY_TRACK" in said)
s = Store([])
r, said = quiet(ps.upload, bundle, TITLE, env={"PLAY_TRACK": "alpha"}, http=s)
check("no Google sign-in settings: skipped", r == "not set up" and s.calls == [] and "GCP_WIF_PROVIDER" in said)

# ---- a new build
s = play()
r, said = quiet(ps.upload, bundle, TITLE, env=ENV, http=s)
check(f"a new build: edit, read, upload, track, commit ({said.strip().splitlines()[-1]})",
      r == "sent" and kinds(s) == ["POST ", "GET /e1/tracks", "GET /e1/bundles", "POST /e1/bundles", "PUT /e1/tracks/alpha", "POST /e1:commit"])
iam = s.calls[2]
check("the token: Google Play only, 10 minutes", json.loads(iam[3]) == {"scope": [ps.SCOPE], "lifetime": "600s"})
up = next(c for c in s.calls if "/upload/" in c[1])
check("the upload: the bundle's bytes, media upload, for this app",
      up[3] == b"PK-bundle-bytes" and "uploadType=media" in up[1] and f"/applications/{ps.PACKAGE}/edits/e1/bundles" in up[1]
      and up[2]["Authorization"] == "Bearer play-token")
put = next(c for c in s.calls if c[0] == "PUT")
check("the track's release: this versionCode, completed, named after the release",
      json.loads(put[3]) == {"track": "alpha", "releases": [{"name": TITLE, "versionCodes": ["6014"], "status": "completed"}]})
check("the token is masked in the log and never printed otherwise", "::add-mask::play-token" in said and said.count("play-token") == 1)

# ---- nothing to do
s = play(tracks=ok({"tracks": [{"track": "alpha", "releases": [{"versionCodes": ["6014"], "status": "completed"}]}]}))
r, _ = quiet(ps.upload, bundle, TITLE, env=ENV, http=s)
check("the track has it already: nothing uploaded, edit thrown away", r == "has it" and kinds(s)[-1] == "DELETE /e1" and not any(c[0] == "PUT" for c in s.calls))
s = play(tracks=ok({"tracks": [{"track": "alpha", "releases": [{"versionCodes": ["6014"], "status": "draft"}]}]}),
         bundles=ok({"bundles": [{"versionCode": 6014}]}))
r, _ = quiet(ps.upload, bundle, TITLE, env=ENV, http=s)
check("the build only in a draft on the track: sent to the testers (completed), no upload",
      r == "sent" and not any("/upload/" in c[1] for c in s.calls) and kinds(s)[-2:] == ["PUT /e1/tracks/alpha", "POST /e1:commit"])
s = play(bundles=ok({"bundles": [{"versionCode": 6007}, {"versionCode": 6020}]}))
r, _ = quiet(ps.upload, bundle, TITLE, env=ENV, http=s)
check("Play has a higher build: nothing sent", r == "newer there" and not any("/upload/" in c[1] for c in s.calls) and kinds(s)[-1] == "DELETE /e1")
s = play(bundles=ok({"bundles": [{"versionCode": 6007}, {"versionCode": 6014}]}))
r, _ = quiet(ps.upload, bundle, TITLE, env=ENV, http=s)
check("Play has the bundle but not on the track: put on the track, no upload",
      r == "sent" and not any("/upload/" in c[1] for c in s.calls) and kinds(s)[-2:] == ["PUT /e1/tracks/alpha", "POST /e1:commit"])

# ---- problems stop the step, with Google's words
s = play(edit=(403, {}, "The caller does not have permission"))
stopped, said = stops(ps.upload, bundle, TITLE, env=ENV, http=s)
check("no rights on Play: stops, with Google's words and what to check", stopped and "does not have permission" in said and "invited in Play Console" in said)
stopped, said = stops(ps.upload, bundle, TITLE, env=dict(ENV, PLAY_TRACK="beta-friends"), http=play())
check("a track that isn't there: stops, listing the tracks", stopped and "alpha, internal" in said)
stopped, said = stops(ps.upload, bundle, TITLE, env=ENV, http=play(upload=(403, {}, "APK signed with the wrong key")))
check("a refused upload stops with Google's words", stopped and "wrong key" in said)
s = play(upload=ok({"versionCode": 6013}))
stopped, said = stops(ps.upload, bundle, TITLE, env=ENV, http=s)
check("a bundle whose versionCode isn't the title's: not put on the track", stopped and not any(c[0] == "PUT" for c in s.calls) and "6013" in said)
s = play(put=(400, {}, "Only releases with status draft may be created on draft app"))
stopped, said = stops(ps.upload, bundle, TITLE, env=ENV, http=s)
check("the track refusing the release stops, nothing committed", stopped and "draft app" in said and not any(":commit" in c[1] for c in s.calls))
stopped, said = stops(ps.upload, bundle, "Build 65", env=ENV, http=play())
check("a title without a version stops before signing in", stopped and "isn't a release title" in said)

# ---- the workflow
yml = open(os.path.join(HERE, "..", ".github", "workflows", "stores.yml"), encoding="utf-8").read()
job = yml.split("\n  play:\n", 1)[-1]  # the play job's part
check("stores.yml: a `play` job in the `stores` environment, with the sign-in token, read-only contents",
      "\n  play:\n" in yml and "environment: stores" in job and "id-token: write" in job and "contents: write" not in job)
check("stores.yml: play runs on the same events as the stores job", "github.event.workflow_run.conclusion == 'success'" in job
      and "github.event.workflow_run.head_branch == 'main'" in job and "github.ref == 'refs/heads/main'" in job)
check("stores.yml: after a release, only the release made from the built commit", "github.event.workflow_run.head_sha" in job and "target_commitish" in job)
check("stores.yml: PLAY_TRACK is the on-switch, a typed build number is digits only", "vars.PLAY_TRACK" in job and "^[0-9]+$" in job)
check("stores.yml: no new secret for Play", "secrets." not in job)

# ---- what it's asked
for args in ([], ["upload"], ["upload", bundle], ["send", bundle, TITLE]):
    r = subprocess.run([sys.executable, os.path.join(HERE, "play_store.py"), *args], capture_output=True, text=True)
    check(f"refuses {args}", r.returncode != 0 and "Sends a released Google Play bundle" in r.stderr)

print("all passed" if not failed else f"{failed} failed")
sys.exit(1 if failed else 0)
