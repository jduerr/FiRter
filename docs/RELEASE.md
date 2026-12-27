# Veröffentlichung

## Android

CI prüft Web und Android ohne privaten Schlüssel. Signiert wird lokal auf Linux mit Node 24, JDK 25, `ANDROID_HOME`, Android SDK 37.0, Build Tools 37.0.0 und systemd-creds. Die APK und ihre SHA-256-Datei sind Release-Anhänge und werden nicht in Git versioniert.

1. Bei Updates `version` in `package.json` und Lockfile sowie `versionName` in `android/app/build.gradle` synchron erhöhen, `versionCode` hochzählen und `CHANGELOG.md` aktualisieren.
2. Auf dem Signierrechner `npm ci` und `npm run release:android -- v1.0.1` ausführen. Das Skript prüft Paketname, Version, Alignment und Signatur. Die Ausgaben liegen in `releases/v1.0.1/`.
3. Mit `sha256sum -c FiRter-1.0.1.apk.sha256` im Ausgabeverzeichnis prüfen. Auf einem Gerät Installation, Bildimport, Presets und Export testen.
4. Erst nach Freigabe den geprüften Commit und das zugehörige Tag pushen. Beispiel für den ersten Entwurf bei konfiguriertem `origin`:

```sh
git push -u origin HEAD
git push origin v1.0.1
gh release create v1.0.1 --draft --verify-tag --title 'FiRter 1.0.1' \
  --notes-file CHANGELOG.md releases/v1.0.1/FiRter-1.0.1.apk{,.sha256}
```

### Schlüssel sichern

Das Skript erwartet `firter.p12` (Alias `firter`) und `password.cred` (systemd-Credential `firter-password`) außerhalb des Repositorys unter `~/.local/share/firter/signing/` oder `$FIRTER_SIGNING_DIR`. Das Credential ist an Rechner und Benutzer gebunden. **Vor der ersten Veröffentlichung den Keystore und das entschlüsselte Kennwort getrennt in einem geschützten Backup bzw. Passwortmanager sichern.** Die Credential-Datei allein reicht für einen Rechnerwechsel nicht. Keinen privaten Schlüssel ins Repository oder in Release-Anhänge aufnehmen.

Zertifikat SHA-256: `9010162a1095214384e506c0d7eb275bd35e6fa1a0fc6bdca020fcb5064be194`. Für Updates denselben Schlüssel verwenden. Der Zertifikatsfingerabdruck bleibt konstant, die APK-Prüfsumme ändert sich je Build.

## HTTPS-PWA über GitHub Pages

In **Settings → Pages → Source** „GitHub Actions“ wählen und unter **Actions** den Workflow „PWA auf GitHub Pages bereitstellen“ manuell starten. Der Build übernimmt den Pfad aus der Pages-Konfiguration. Der Workflow stellt den Web-Build bereit, keine APK. Vor dem Start die Sichtbarkeit der Website prüfen. Der Standard-CI-Workflow veröffentlicht keine Website.
