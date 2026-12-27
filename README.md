# <img src="src/assets/icon/lens.svg" width="36" alt=""> FiRter

Lokaler IR-Fotoeditor mit Ionic/Angular und Capacitor. Android-ID: `de.whilecoffee.firterapp`. Die Bildverarbeitung mit Canvas 2D liegt in `src/app/home/engine.ts` und `color.ts`. Vorschau, Preset-Miniaturen und Export nutzen dieselben Einstellungen. Es gibt keine Laufzeitabhängigkeit vom benachbarten WCIEditor oder einem Backend.

![FiRter auf dem Desktop](docs/desktop.webp)

<details>
<summary>Ansicht auf dem Smartphone</summary>
<img src="docs/mobile.webp" width="320" alt="FiRter mit Android-Bildschirmgröße">
</details>

## Installation

- **Android ab 8.0:** [Signierte APK herunterladen](https://github.com/jduerr/FiRter/releases/latest) und die SHA-256-Prüfsumme vergleichen. Beim Wechsel von einer lokal installierten Debug-APK muss diese zuerst deinstalliert werden. Dabei gehen lokal gespeicherte Presets verloren. Importdateien vorher sichern.
- **Browser:** [FiRter öffnen](https://jduerr.github.io/FiRter/). Die PWA benötigt für die Installation HTTPS oder localhost. Nach dem ersten vollständigen Laden kann sie offline gestartet werden.
- [Versionshinweise](CHANGELOG.md) · [Release und GitHub Pages](docs/RELEASE.md)

## Start und Build

Mit Node 24, npm und für Android dem Android SDK 37 und JDK 25 getestet.

```sh
npm ci
npm start
```

Für die Offline-PWA `npm run build` ausführen und `www/` am Webroot über HTTPS oder localhost statisch ausliefern. Unbekannte Navigationspfade wie `/home` auf `index.html` zurückführen. Der Angular-Service-Worker lädt die App, lokale Schriftarten, Icons und das Beispielbild beim ersten Online-Aufruf. Der Entwicklungsserver nutzt keinen Service Worker. Wenn der Browser `beforeinstallprompt` sendet, bietet FiRter die Installation einmal pro Browserprofil und Origin an. Im Standalone-Modus und in Capacitor entfällt die Abfrage.

```sh
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

Debug-APK: `android/app/build/outputs/apk/debug/app-debug.apk`. Signierte APK für die direkte Verteilung: `npm run release:android` mit eingerichtetem Signierschlüssel.

## Bedienung

- JPEG oder PNG über „Bild öffnen“ oder per Drag-and-drop laden. Das Öffnen eines anderen Bildes verwirft die aktuelle Bearbeitung. Das Beispiel lässt sich über das Logo erneut laden.
- Im Bereich Infrarot mit der Pipette eine neutrale Fläche auswählen, anschließend bei Bedarf Rot und Blau tauschen und die Ausgabekanäle fein abstimmen. Auf Touchscreens zum Scrollen senkrecht wischen. Zum Ändern die Leiste 350 ms gedrückt halten, bis der Regler rosa wird, und dann waagerecht ziehen. Loslassen sperrt ihn wieder. Doppelklick auf den Reglernamen setzt ihn zurück. Strg/Cmd+Z und Umschalt+Strg/Cmd+Z bedienen den Verlauf.
- „Vergleichen“ zeigt die Originalfarben bei gleichem Zuschnitt und Rahmen. Bei Vergrößerung lässt sich das Bild verschieben. Der Anzeigezoom hat keinen Einfluss auf den Export.
- Presets über das Upload-Symbol einzeln oder als ZIP importieren. Über das Regler-Symbol neben dem Import lassen sich Namen ändern und Einträge löschen. Presets bleiben im lokalen Website- bzw. App-Speicher. Fotos und Verlauf bleiben nur in der aktuellen Sitzung. Beim Löschen der App-Daten gehen auch die importierten Presets verloren.
- Export als JPEG oder PNG ohne EXIF, bis 50 Megapixel, abhängig von Canvas- und Speichergrenzen des Geräts. JPEG setzt transparente Bereiche auf Weiß. Android 10+ speichert direkt in `Pictures/FiRter` oder über die Systemdateiauswahl. Auf älteren Android-Versionen öffnet sich die Dateiauswahl. Browser nutzen den Speicherdialog oder Download.

## Kompatibilität

`import.ts` liest Lightroom `.xmp`, ältere `.lrtemplate` und [LightCraft](https://github.com/storytold/lightcraft) `.lcpreset` mit `format: lightcraft.preset` und `presets[].settings`. ZIP-Archive dürfen diese drei Dateitypen enthalten. Grenzwerte pro Import: 500 Presets, 16 MB pro Datei, 24 MB entpackte Preset-Daten pro ZIP.

Globale Licht- und Farbregler, Weißabgleich, Schwarzweiß, Vignette, HSL-Bänder, Farbkorrektur, Master-Punktkurve aus XMP/LightCraft und der LightCraft-Kanalmixer werden auf das eigene sRGB-Modell übertragen. Klarheit und Dunstentfernung fließen näherungsweise in den Kontrast ein. Herstellerspezifische Profile, Masken, Objektivkorrekturen, RAW/DNG und weitere Spezialparameter werden nicht ausgewertet. Das Ergebnis kann vom Originalprogramm abweichen.

## Tests und Bildquelle

`npm test -- --watch=false` und `npm run lint`. Das [Landschaftsfoto](https://images.unsplash.com/photo-1470770841072-f978cf4d019e) von Luca Bravo wurde für FiRter digital in IR-Falschfarben bearbeitet ([Unsplash-Lizenz](https://unsplash.com/license)). Das Blendenlogo ist als SVG in `src/assets/icon/lens.svg` enthalten. Bedienicons: Lucide. Schrift: Inter.

## Lizenz und Namensnennung

Die eigenen Beiträge zu FiRter einschließlich des Blendenlogos stehen unter der [MIT-Lizenz](LICENSE), © 2026 Johannes Dürr (WhileCoffee). Bei Weitergabe von Kopien oder wesentlichen Teilen müssen der Copyright- und der vollständige Lizenzhinweis erhalten bleiben. Eine sichtbare Nennung in jeder Benutzeroberfläche verlangt MIT nicht.

Die [Drittanbieterhinweise](src/assets/THIRD_PARTY_NOTICES.txt) sind Bestandteil der Verteilung. In der App: **FiRter-Logo → Lizenzen und Bildnachweis**. Bei Änderungen der Abhängigkeiten die Hinweise anhand von `package-lock.json`, `www/3rdpartylicenses.txt` und `android/gradlew -p android :app:dependencies --configuration releaseRuntimeClasspath` prüfen und aktualisieren.

- [Beispielfoto von Luca Bravo](https://unsplash.com/photos/zAjdgNXsMeg), auch in den Screenshots: [Unsplash License](https://unsplash.com/license), für FiRter in Falschfarben bearbeitet. Das Foto ist von MIT ausgenommen.
- Inter: SIL Open Font License 1.1. Lucide einschließlich der Feather-Anteile: ISC und MIT. Ionic, Capacitor und Angular: MIT. RxJS, AndroidX, Kotlin, Cordova und Gradle Wrapper: Apache-2.0. Weitere Komponenten und vollständige Texte siehe Drittanbieterhinweise.
- Die Namen Lightroom und LightCraft bezeichnen die unterstützten Dateiformate. Das Projekt ist unabhängig. Der Importer ist eine eigene Implementierung; keine fremden Presets oder Programmteile dieser Editoren sind enthalten.

## Datenschutz

FiRter verarbeitet die Bilder lokal. Die App verwendet weder Analyse- noch Werbedienste. Importierte Presets und die Entscheidung zur Installationsabfrage verbleiben im lokalen Speicher. Beim Aufruf der Webversion verarbeitet GitHub Pages Verbindungsdaten, einschließlich der IP-Adresse ([GitHub-Datenschutz](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)). Kontakt: [Johannes Dürr](https://github.com/jduerr).
