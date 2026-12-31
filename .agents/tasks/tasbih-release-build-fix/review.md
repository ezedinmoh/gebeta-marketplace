# Widget provider metadata repointed at the Glance loading layout

The release build was failing at `:app:processReleaseResources` because the appwidget provider metadata (`android/app/src/main/res/xml/tasbih_widget_info.xml`) declared `android:initialLayout="@layout/tasbih_widget"`, and no layout by that name exists anywhere in the app or the `tasbih-widget` Expo module — the widget UI is composed entirely with Glance, so there is no widget layout XML to point at. The fix changes that reference to `@layout/glance_default_loading_layout`, the layout the `androidx.glance:glance-appwidget` library itself ships and uses as its loading view, and applies the same change to the template inside the config plugin (`plugins/tasbih-widget-plugin.ts`) so a future `prebuild` regeneration cannot reintroduce the dangling reference. The commit message records `./gradlew assembleRelease` succeeding in 12m57s with the APK at `android/app/build/outputs/apk/release/app-release.apk`, which matches what is on disk. **Watch for:** the compiled plugin artifact `plugins/tasbih-widget-plugin.js` is updated on disk but left untracked, so the repo state a fresh clone gets differs from the state that produced this build (likely).

**Verdict**: APPROVED

## High-level view

The dangling resource reference is resolved by pointing the provider metadata at the library's own loading layout rather than by inventing a `tasbih_widget` layout XML. That is the right call for this codebase: the widget renders through `TasbihWidget.provideGlance`/`provideContent`, and Glance replaces the initial layout with the composed UI as soon as the first session runs, so a hand-written layout would be dead weight that only exists to satisfy the linker.

Resource visibility works because the app module itself depends on `androidx.glance:glance-appwidget:1.1.0` (already present in `android/app/build.gradle` before this change), so the app-side `@layout/glance_default_loading_layout` reference resolves at link time. I verified the AAR in the Gradle cache actually contains `res/layout/glance_default_loading_layout.xml`.

The fix is deliberately mirrored in two places: the checked-in Android resource and the string template in the Expo config plugin that (re)generates that resource. Without the template change, `expo prebuild --clean` would rewrite the metadata with the broken reference and the next release build would fail the same way.

The recorded build outcome is consistent with the repository state: the APK exists at the documented path with a release variant and `com.ezedinmoh.tasbih` application id, timestamped one minute before the commit that claims it.

<details>
<summary>Issues (1)</summary>

1. **Untracked compiled plugin artifact** — `plugins/tasbih-widget-plugin.js` embeds the corrected `glance_default_loading_layout` template and is newer than the committed `.ts`, but it is not committed. Node resolution prefers `.js` over `.ts`, so local prebuilds use the untracked file while a fresh clone falls back to the `.ts`. Commit the `.js` (it is a generated artifact the app already depends on at `app.json`'s `./plugins/tasbih-widget-plugin` entry) or delete it and rely on the `.ts`, so the two cannot drift.

</details>

<details>
<summary>Details</summary>

### Why the library loading layout instead of a new `tasbih_widget` layout

The task brief offered two candidate fixes: add a layout resource named `tasbih_widget`, or correct the `initialLayout` reference. The committed change takes the second path, and it is the better of the two for this widget. `TasbihWidget` extends `GlanceAppWidget`, sets `SizeMode.Responsive` over three sizes, and builds its content through `provideContent` with `SmallLayout`/`MediumLayout`/`LargeLayout` composables reading state from `TasbihWidgetState`. Nothing in the widget sources or either module references `R.layout` at all, so any `res/layout/tasbih_widget.xml` added to satisfy the linker would be a UI the app never displays — precisely the "invented widget UI" the task rules out. Pointing `initialLayout` at the Glance default loading layout also matches the library's own behavior: Glance uses that same layout as the view shown while the first composition is in flight, so the widget's visible lifecycle is unchanged from what the existing implementation assumes. The AAR at `~/.gradle/caches/.../glance-appwidget-1.1.0.aar` contains `res/layout/glance_default_loading_layout.xml` (confirmed), and the app module already carries `implementation 'androidx.glance:glance-appwidget:1.1.0'`, which is what makes the reference resolvable from app-owned metadata. Confidence: confirmed.

### Template and generated resource kept in sync

The config plugin's `withWidgetResources` step writes `tasbih_widget_info.xml` into `android/app/src/main/res/xml/` only when the file does not already exist. That makes the committed template string the source of truth for clean prebuilds and the checked-in XML the source of truth for incremental ones. The change edits both, so neither regeneration path can resurrect `@layout/tasbih_widget`. The receiver registration and `@xml/tasbih_widget_info` meta-data reference in the manifest template are untouched, as are `@drawable/widget_preview` and the provider sizing attributes, so no other part of the widget contract shifted. Confidence: confirmed.

### Untracked compiled plugin beside its source

`app.json` registers the plugin as `./plugins/tasbih-widget-plugin`, which resolves extensionlessly. With both `plugins/tasbih-widget-plugin.ts` (tracked) and `plugins/tasbih-widget-plugin.js` (untracked) present, Node resolution picks the `.js` first, so the local prebuild that produced this Android project consumed the compiled copy — whose embedded template does carry the corrected layout reference. The `.js` header says it is compiled from the `.ts` and must be regenerated when the source changes, and it is currently in sync with the committed `.ts`. The risk is purely that the artifact is invisible to the commit history: a fresh clone resolves the `.ts` (correct today), but the next source edit that forgets to regenerate the `.js` will silently diverge local and cloned prebuild behavior. Committing or deleting the `.js` removes the fork. Confidence: likely — I verified both files' current contents and the resolution order Node uses, but did not execute a prebuild to observe which file Expo actually loads.

### Recorded build outcome and APK consistency

The commit message claims `cd android && ./gradlew assembleRelease` produced `BUILD SUCCESSFUL in 12m 57s` with the APK at `android/app/build/outputs/apk/release/app-release.apk`. On disk that file exists (173 MB), with `output-metadata.json` beside it describing a `release` variant for application id `com.ezedinmoh.tasbih`, versionCode 1, and baseline profiles for minApi 28 and 31 — consistent with a real release assembly rather than a stale debug artifact. The APK's mtime (18:36) precedes the commit timestamp (18:37) by under a minute, matching a build-then-commit sequence. The APK's size reflects the dev-client/dev-menu dependency set this project builds release variants with; that dependency configuration predates this change and is out of scope here. Per the task instructions I did not re-run the Gradle suite and judged the recorded outcome against these artifacts. Confidence: confirmed.

</details>

<details>
<summary>File map</summary>

- `android/app/src/main/res/xml/tasbih_widget_info.xml` — provider metadata's `android:initialLayout` repointed from the nonexistent `@layout/tasbih_widget` to `@layout/glance_default_loading_layout`.
- `plugins/tasbih-widget-plugin.ts` — the plugin's embedded template for the same XML file updated identically, so prebuild regeneration preserves the fix.
- `plugins/tasbih-widget-plugin.js` (untracked, on disk only) — compiled copy of the plugin carrying the same corrected template; see the issues list.

Full diff: `git -C /home/ezedinmoh/Projects/App-Projects/tasbih-app show b476ead`.

</details>
