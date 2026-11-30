#!/usr/bin/env bash
set -euo pipefail
base_dir="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
data_root="${XDG_DATA_HOME:-$HOME/.local/share}"
install_root="$data_root/wordkeep-alpha"
desktop_root="$data_root/applications"
if [[ ! -x "$base_dir/wordkeep" ]]; then
  echo 'Lancez ce script depuis le dossier extrait de WordKeep.' >&2
  exit 1
fi
mkdir -p "$data_root" "$desktop_root"
staging="$(mktemp -d "$data_root/.wordkeep-update.XXXXXXXX")"
backup=''
swapped=false
cleanup() {
  result=$?
  if [[ "$result" -ne 0 && "$swapped" = true && -n "$backup" && -d "$backup" ]]; then
    mv "$install_root" "$data_root/wordkeep-alpha.failed-$(date +%s)"
    mv "$backup" "$install_root"
  fi
  if [[ -d "$staging" ]]; then rm -rf -- "$staging"; fi
  exit "$result"
}
trap cleanup EXIT
cp -a "$base_dir/." "$staging/"
chmod +x "$staging/wordkeep"
if [[ -e "$install_root" ]]; then
  backup="$data_root/wordkeep-alpha.backup-$(date +%Y%m%d%H%M%S)-$RANDOM"
  mv "$install_root" "$backup"
fi
if ! mv "$staging" "$install_root"; then
  if [[ -n "$backup" ]]; then mv "$backup" "$install_root"; fi
  exit 1
fi
swapped=true
desktop_temp="$(mktemp "$desktop_root/.wordkeep.XXXXXXXX")"
cat > "$desktop_temp" <<DESKTOP
[Desktop Entry]
Type=Application
Name=WordKeep ALPHA
Comment=Coffre local chiffré et accès rapides — par @guestop89
Exec="$install_root/wordkeep" %U
Icon=$install_root/wordkeep.png
Terminal=false
Categories=Utility;Security;
StartupWMClass=WordKeep
DESKTOP
chmod 644 "$desktop_temp"
mv "$desktop_temp" "$desktop_root/wordkeep-alpha.desktop"
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$desktop_root" >/dev/null 2>&1 || true
fi
printf 'WordKeep ALPHA installé. Relancez l’application pour utiliser la mise à jour.\nVotre coffre et vos données restent dans ~/.config/WordKeep.\n'
if [[ -n "$backup" ]]; then printf 'Version précédente conservée : %s\n' "$backup"; fi
