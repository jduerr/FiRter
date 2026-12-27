# FiRter 1.0.2

- Senkrechtes Wischen über Regler scrollt die Werkzeugleiste. Antippen und kleine Fingerbewegungen verändern den Wert nicht.
- Zum Ändern 350 ms gedrückt halten und dann waagerecht ziehen. Loslassen sperrt den Regler wieder. Mit der Maus bleibt die direkte Bedienung erhalten. Der Finger kann an einer beliebigen Stelle der Leiste ansetzen.
- Größere Touchflächen und sichtbare Hervorhebung während der Bearbeitung.

Android: Update über die signierte Version 1.0.1 möglich (versionCode 3).

# FiRter 1.0.1

Erste Android- und Web-Version für die lokale Entwicklung von JPEG- und PNG-Aufnahmen.

- Weißabgleich mit Pipette, RGB-Kanalmixer, Rot-Blau-Tausch und Histogramm
- Presets für Infrarot und Farbe, Import aus Lightroom und LightCraft einschließlich ZIP
- Zuschnitt, Rahmen, Vorher-Nachher-Vergleich und Export ohne EXIF
- Offline-PWA und Android-Galerieexport ab Android 10

Die Preset-Umsetzung ist eine Annäherung. Masken und proprietäre Profile werden nicht übernommen. Die native Galerieablage wurde noch nicht auf einem Android-Gerät geprüft.

**Android:** `de.whilecoffee.firterapp`, Version 1.0.1 (2), ab Android 8.0. Beim Umstieg von der Debug-APK zuerst die Preset-Quelldateien sichern und die Debug-App deinstallieren.
