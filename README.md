# mirror-of-water

A fashionable digital interaction experience.

Interactive companion page for a golden-bird earring (ESP32-C6 round AMOLED). The camera mirror finds the earring by the
2 Hz pulse of its rim, asks it over Web Bluetooth to release the bird, and the bird leaves the earring, turns into light
and flies away with the flock.

- `index.html` — the page (no on-screen text). Keep the earring on its USB cable and click once to link it (Chrome, Web Serial).
  Hold the earring in the gold ring on the water: the page asks it to flash twice, recognises it, and the bird flies out of
  the ring, circles the hall, skims the water, turns into light and leaves with the flock.
  Keys: S simulate · R recall · B link over Bluetooth instead · D brightness trace · F fullscreen
- `earring_preview.html` — preview of the earring screen

Personal art project. Open in Chrome on a computer (camera + Web Serial / Web Bluetooth).
