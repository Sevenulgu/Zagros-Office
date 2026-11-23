# Riktlinjer för bidrag och agenter i Zagros Office

- **Höj alltid versionsnumret vid varje kodändring, buggfix eller förbättring** i `app/`, `windows/` eller `build/`:
  - Kör `python3 build/bump_version.py patch` (buggfix / mindre justering), `minor` (ny funktion) eller `major` (större uppgradering).
  - Detta uppdaterar `app/release.js` och `README.md`, verifieras automatiskt av CI på varje Pull Request (`.github/workflows/papyra-13.yml`) och utlöser automatisk Windows-paketering + GitHub Release vid merge till `main` (`.github/workflows/windows-release.yml`).
- Bygg om `build/Papyra.html` med `python3 build/build_html.py` och kör Playwright-testsviten innan commit/PR.
