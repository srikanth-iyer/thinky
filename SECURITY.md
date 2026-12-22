# Security

thinky reads and writes your notes, starts from links (`leanoutliner://`), receives highlights from
a browser extension and installs its own updates, so security problems matter.

## Reporting a problem

Please **don't** open a public issue for a security problem. Use GitHub's private report instead:
the repository's **Security** tab › **Report a vulnerability**
(https://github.com/srikanth-iyer/thinky/security/advisories/new). Include what you found, how to
reproduce it, and which build you tried (Settings › About shows it).

You'll get an answer as soon as possible. This is a one-person project, so please allow a few days.

## Supported versions

Only the newest release is supported; the app updates itself (Settings › About › Update now).

## How updates are protected

- Each installer and APK has a small signature file, signed with an ECDSA P-256 key that never leaves
  CI's secrets. Before installing, the app checks that signature, the file's SHA-256, that the file was made for
  the release it asked for, and that its version is higher than its own. Otherwise nothing is installed.
- Android also only installs an update signed with the same certificate as the app; the app checks
  that first too. The Google Play version is updated by Google Play alone.

## Known limits

- thinky's receiver answers three extension IDs: the store copies' (Edge Add-ons, Chrome Web Store)
  and the one loaded by hand, whose ID is fixed by the public key in `browser/manifest.json`, so
  another unpacked extension can claim it and talk to thinky's receiver. The receiver adds highlights and journal
  notes as plain words, with a link to the web page they came from, to the last notes folder. It also
  answers that folder's name, the addresses of the articles you have a page or a waiting quick capture for, and the
  words of the notes on those pages (your own too) and of those captures. So the worst such an extension can
  do is add notes and read those, not the rest of your notes.
- Pictures on `https://` websites that a note links to (and a YouTube video's small picture) are loaded from
  those websites when the note is shown, so a website can tell its picture was viewed.
- The release program keeps two self-test modes CI runs on it (`--capture-box-selftest`,
  `--hotkey-selftest`). Only a command typed on the computer reaches them; links can't.
