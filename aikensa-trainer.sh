#!/usr/bin/env bash
# AIKENSA Trainer on Ubuntu 22.04 or newer.
#
#   ./aikensa-trainer.sh             start the app; installs what is missing the first time
#   ./aikensa-trainer.sh --setup     install or repair, then start
#   ./aikensa-trainer.sh --shortcut  add the app to the application menu and the desktop
#   ./aikensa-trainer.sh --browser   show the app in the web browser instead of its own window
set -u
cd "$(dirname "$(readlink -f "$0")")" || exit 1
ROOT=$PWD
VENV="$ROOT/.aikensa-venv-cpython"
PYTHON="$VENV/bin/python"
# Ubuntu's Python sees the WebKit window libraries, which come from apt; conda or pyenv Pythons do not.
SYSTEM_PYTHON=/usr/bin/python3
PACKAGES=(python3-venv python3-pip git zenity python3-gi python3-gi-cairo gir1.2-gtk-3.0 gir1.2-webkit2-4.1 libgl1)

fail() {
  echo
  echo "$1"
  # A terminal opened for the setup would close before the message can be read.
  [ -t 0 ] && read -r -p "Press Enter to close. " _
  exit 1
}

packages_ready() { "$PYTHON" -m aikensa_trainer.update; }
torch_ready() { "$PYTHON" -c "import torch, torchvision; assert torch.version.cuda is not None" >/dev/null 2>&1; }

setup() {
  [ "$(id -u)" -ne 0 ] || fail "Run this as your normal user, not with sudo. It asks for the password itself."
  local missing=() name
  for name in "${PACKAGES[@]}"; do
    dpkg-query -W -f='${Status}' "$name" 2>/dev/null | grep -q "ok installed" || missing+=("$name")
  done
  if [ ${#missing[@]} -gt 0 ]; then
    echo "These Ubuntu packages are needed: ${missing[*]}"
    echo "Installing them needs your password (sudo)."
    { sudo apt-get update && sudo apt-get install -y "${missing[@]}"; } || fail "The Ubuntu packages could not be installed."
  fi
  "$SYSTEM_PYTHON" -c "import sys; assert sys.version_info >= (3, 10)" 2>/dev/null ||
    fail "Python 3.10 or newer is required (Ubuntu 22.04 or newer)."
  if [ ! -x "$PYTHON" ]; then
    echo "Creating the AIKENSA virtual environment..."
    "$SYSTEM_PYTHON" -m venv --system-site-packages "$VENV" || fail "The virtual environment could not be created."
  fi
  if ! torch_ready; then
    echo "Installing CUDA-enabled PyTorch. This download can be several gigabytes."
    "$PYTHON" -m pip install --upgrade pip || fail "pip could not be updated. Check the internet connection."
    "$PYTHON" -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cu128 ||
      fail "PyTorch could not be installed."
  fi
  if ! packages_ready >/dev/null 2>&1; then
    echo "Installing AIKENSA modules. An internet connection is required."
    "$PYTHON" -m pip install -r aikensa_trainer/requirements.txt || fail "The AIKENSA modules could not be installed."
    packages_ready || fail "Some AIKENSA modules are still missing."
  fi
}

shortcut() {
  local menu="${XDG_DATA_HOME:-$HOME/.local/share}/applications" desktop file
  file="$menu/aikensa-trainer.desktop"
  case "$ROOT" in
    # These have a meaning of their own in a desktop file.
    *[\"\\\`\$%]*) fail "Move the AIKENSA folder to a path without quotes, backslashes, \$ or % first: $ROOT" ;;
  esac
  mkdir -p "$menu" || fail "The application menu folder could not be created."
  printf '%s\n' "[Desktop Entry]" "Type=Application" "Name=AIKENSA Trainer" \
    "Exec=\"$ROOT/aikensa-trainer.sh\"" "Icon=$ROOT/aikensa_trainer/favicon.svg" \
    "Terminal=false" "StartupWMClass=aikensa-trainer" "Categories=Development;" > "$file" || fail "The menu entry could not be written."
  echo "Added AIKENSA Trainer to the application menu."
  desktop=$(xdg-user-dir DESKTOP 2>/dev/null)
  if [ -n "$desktop" ] && [ -d "$desktop" ] && [ "$desktop" != "$HOME" ]; then
    cp "$file" "$desktop/" && chmod +x "$desktop/aikensa-trainer.desktop"
    # Ubuntu asks before it starts a new desktop file, unless it is marked as trusted.
    gio set "$desktop/aikensa-trainer.desktop" metadata::trusted true 2>/dev/null
    echo "Added AIKENSA Trainer to the desktop."
  fi
}

case "${1:-}" in
  --shortcut) shortcut; exit ;;
  --setup)
    setup
    "$PYTHON" -m aikensa_trainer.app --no-update --after-setup ||
      fail "The window could not start. Try: ./aikensa-trainer.sh --browser"
    exit ;;
  --browser)
    [ -x "$PYTHON" ] || setup
    exec "$PYTHON" -u -m aikensa_trainer.server ;;
  "") ;;
  *) echo "Unknown option: $1"; exit 2 ;;
esac

if [ ! -x "$PYTHON" ]; then
  if [ ! -t 0 ] && command -v gnome-terminal >/dev/null; then
    # Started from the menu: show the installation.
    exec gnome-terminal -- bash "$ROOT/aikensa-trainer.sh" --setup
  fi
  exec bash "$ROOT/aikensa-trainer.sh" --setup
fi
# The window checks for updates and missing packages itself (aikensa_trainer/app.py).
exec "$PYTHON" -m aikensa_trainer.app
