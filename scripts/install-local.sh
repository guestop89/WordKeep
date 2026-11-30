#!/usr/bin/env bash
set -euo pipefail
base_dir="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
install_root="${XDG_DATA_HOME:-$HOME/.local/share}/wordkeep-alpha"
desktop_root="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
if [[ ! -x "$base_dir/wordkeep" ]]; then
  echo 'Lancez ce script depuis le dossier extrait de WordKeep.' >&2
  exit 1
fi
mkdir -p "$install_root" "$desktop_root"
cp -a "$base_dir/." "$install_root/"
chmod +x "$install_root/wordkeep"
cat > "$desktop_root/wordkeep-alpha.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=WordKeep ALPHA
Comment=Coffre local chiffré — par @guestop89
Exec="$install_root/wordkeep" %U
Icon=$install_root/wordkeep.png
Terminal=false
Categories=Utility;Security;
StartupWMClass=WordKeep
DESKTOP
chmod 644 "$desktop_root/wordkeep-alpha.desktop"
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$desktop_root" >/dev/null 2>&1 || true
fi
printf 'WordKeep ALPHA installé pour votre compte.\nOuvrez WordKeep ALPHA depuis le menu des applications.\nDonnées : ~/.config/WordKeep (à conserver lors des mises à jour).\n'
