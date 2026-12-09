# AIKENSA Trainer: agent guidance

- Treat `ref` as read-only reference material. Do not delete it without explicit
  confirmation; the original detection and pose notebooks document training.
- This is a local Windows/browser application. The loopback server requires a
  per-session token and an origin check for state-changing endpoints. Preserve
  that boundary and never expose the service on a network interface.
- Keep original images and labels unchanged. Never silently overwrite existing
  datasets or projects. Preserve source grouping in train/validation splits.
- Run training and prediction outside the browser server and show failures to
  the user. Do not silently fall back from GPU to CPU.
- Keep English and Japanese UI text in sync. Avoid assuming that a visual
  warning can predict an exact VRAM requirement.
- Run `python -m unittest discover -s aikensa_trainer\tests -v` in the
  application environment after modifying the code.
