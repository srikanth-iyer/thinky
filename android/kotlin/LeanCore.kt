// The app's own Rust code, for the "Add a note" pop-up (QuickCaptureActivity), which also works
// while the app is closed: it loads the app's library itself and adds through
// src-tauri/src/android_capture.rs, so a note goes exactly where the app and the Windows box put it.
// The package line and __RUST_LIB__ (the library's name, from src-tauri/Cargo.toml) are filled in by
// scripts/android_overlay.py, which also checks the package: the Rust function's name
// (Java_com_srikanth_leanoutliner_LeanCore_capture) depends on it.

import android.content.Context
import android.net.Uri
import android.os.Build
import org.json.JSONObject
import java.util.Calendar
import java.util.Locale

object LeanCore {
  /** The core's limit for a picture or file (outline_core::app::MAX_ASSET_BYTES): read one byte more,
   *  so the core says it's too big. */
  private const val MAX_BYTES = 25_000_000

  @Volatile private var loaded = false

  /** In Rust: JSON in, JSON out (see android_capture.rs); bytes = a shared picture, or null. */
  @JvmStatic external fun capture(args: String, bytes: ByteArray?): String?

  /** Loads the app's library (a no-op when the app already runs in this process). Null when it
   *  worked, else why not, in words to show. Slow-ish the first time: call it off the screen's thread. */
  @Synchronized fun load(): String? {
    if (loaded) return null
    return try {
      System.loadLibrary("__RUST_LIB__")
      loaded = true
      android.util.Log.i("LeanCore", "loaded __RUST_LIB__")
      null
    } catch (e: Throwable) {
      android.util.Log.w("LeanCore", "couldn't load __RUST_LIB__", e)
      "Couldn't start the part of the app that adds notes (${e.message ?: e.javaClass.simpleName})."
    }
  }

  /** A note that couldn't be added: the reason to show, and a picture already copied, if any (its
   *  Markdown: the next try adds that instead of copying it again). */
  class Failed(message: String, val link: String? = null) : Exception(message)

  /** What every call sends: the app's own folders (as Tauri gives them to the app: cacheDir and
   *  dataDir, so the notes folder is read with the app's index cache), the notes folder, and the
   *  phone's day and time. */
  private fun base(ctx: Context): JSONObject {
    val c = Calendar.getInstance()
    val data = if (Build.VERSION.SDK_INT >= 24) ctx.dataDir.absolutePath else ctx.applicationInfo.dataDir
    return JSONObject()
      .put("cache", ctx.cacheDir.absolutePath)
      .put("data", data)
      .put("vault", Journal.vault(ctx)?.path ?: "")
      .put("y", c.get(Calendar.YEAR)).put("m", c.get(Calendar.MONTH) + 1).put("d", c.get(Calendar.DAY_OF_MONTH))
      .put("time", String.format(Locale.US, "%02d:%02d", c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE)))
  }

  /** One call into the core at a time: an add reads the page and writes it back, so two at once (a
   *  quick run of "Add to thinky" selections, each on its own helper thread) could lose one. */
  private val oneAtATime = Any()

  private fun call(args: JSONObject, bytes: ByteArray? = null): JSONObject {
    load()?.let { throw Failed(it) }
    val out: String = (try { synchronized(oneAtATime) { capture(args.toString(), bytes) } } catch (e: Throwable) {
      throw Failed("Couldn't add it (${e.message ?: e.javaClass.simpleName}), so nothing was added.")
    }) ?: throw Failed("Couldn't add it, so nothing was added.")
    val r = try { JSONObject(out) } catch (e: Exception) { throw Failed("Couldn't add it ($out).") }
    if (!r.optBoolean("ok", false)) throw Failed(r.optString("error", "Couldn't add it."), r.optString("link", "").ifEmpty { null })
    return r
  }

  /** Where notes go now (config.edn as it is): today's journal's title or the page's name, and the
   *  word a to-do starts with there (TODO, or LATER with `:preferred-workflow :now`). */
  fun where(ctx: Context): Pair<String, String> {
    val r = call(base(ctx).put("cmd", "where"))
    return r.optString("page") to r.optString("todo", "TODO").ifEmpty { "TODO" }
  }

  /** The passages of the web page at `url` already in the notes (Build 46; read only): the page's name
   *  ("" when the notes have no page for it) and each passage's plain words, in the page's order. */
  fun kept(ctx: Context, url: String): Pair<String, List<String>> {
    val r = call(base(ctx).put("cmd", "kept").put("url", url))
    val a = r.optJSONArray("highlights")
    val words = (0 until (a?.length() ?: 0)).map { a!!.getJSONObject(it).optString("plain") }.filter { it.isNotBlank() }
    return r.optString("page") to words
  }

  /** What a share starts the pop-up with (`subject`: the page's title, `body`: the shared text): a page
   *  shared alone becomes one neat, harmless link, "[Title · site](address)", by the core's own rules;
   *  else the title and the text as they came. Also the web address found in it ("" if none). Needs no
   *  notes folder. Call it off the screen's thread (it may load the library). */
  fun share(subject: String, body: String): Pair<String, String> {
    val r = call(JSONObject().put("cmd", "share").put("subject", subject).put("body", body))
    return r.optString("text") to r.optString("url")
  }

  /** Typed or shared words → a note in the quick capture template. Returns the file written. */
  fun addText(ctx: Context, text: String): String = call(base(ctx).put("text", text)).optString("rel")

  /** Words selected in another app ("Add to thinky", SelectionCaptureActivity): added the same way,
   *  but kept as plain words and lines (the core's clip::defuse and guard, at most 20,000
   *  characters), as the Edge extension's highlights are. */
  fun addSelected(ctx: Context, text: String): String = call(base(ctx).put("text", text).put("plain", true)).optString("rel")

  /** A shared picture: copied into assets/ by the core (Logseq's name; its own extension, else its
   *  type's), then linked in the media template, or under `text`, the words that came with it or were
   *  typed, in the same note. `link`: one copied by an earlier try. */
  fun addPicture(ctx: Context, uri: Uri, name: String, link: String?, text: String): String {
    if (link != null) return call(base(ctx).put("link", link).put("text", text)).optString("rel")
    val typeExt: String = (try {
      ctx.contentResolver.getType(uri)?.let { android.webkit.MimeTypeMap.getSingleton().getExtensionFromMimeType(it) }
    } catch (e: Exception) { null }) ?: ""
    val bytes = try {
      val input = ctx.contentResolver.openInputStream(uri) ?: throw Failed("Couldn't open the picture, so nothing was added.")
      input.use { i ->
        val out = java.io.ByteArrayOutputStream()
        val buf = ByteArray(64 * 1024)
        while (out.size() <= MAX_BYTES) {
          val n = i.read(buf)
          if (n < 0) break
          out.write(buf, 0, n)
        }
        out.toByteArray()
      }
    } catch (e: Failed) { throw e } catch (e: Throwable) {
      throw Failed("Couldn't read the picture (${e.message ?: e.javaClass.simpleName}), so nothing was added.")
    }
    return call(base(ctx).put("name", name).put("typeExt", typeExt).put("text", text), bytes).optString("rel")
  }
}
