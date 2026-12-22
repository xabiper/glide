#!/bin/bash
# Installs (or updates) Glide on a Mac with an Apple chip.
#   curl -fsSL https://raw.githubusercontent.com/xabiper/glide/main/install.sh | bash
# It downloads the newest release from GitHub, checks it against the release's checksum, and puts Glide in Applications.
# No password needed. Your tabs and settings are kept.
set -euo pipefail

main() {
  local from="${GLIDE_FROM:-https://github.com/xabiper/glide/releases/latest/download}" dir="${GLIDE_DIR:-}" tmp want got app n=0
  [ "$(uname -s)" = Darwin ] || { echo "This one is for Macs. On Windows, see https://github.com/xabiper/glide"; exit 1; }
  [ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" = 1 ] || { echo "Glide needs a Mac with an Apple chip (M1 or newer)."; exit 1; }

  # Where Glide already is, or Applications, or the Applications folder in your home folder.
  if [ -z "$dir" ]; then
    if [ -d "$HOME/Applications/Glide.app" ]; then dir="$HOME/Applications"
    elif [ -w /Applications ]; then dir=/Applications
    else dir="$HOME/Applications"; fi
  fi
  app="$dir/Glide.app"

  tmp="$(mktemp -d)"; trap "rm -rf '$tmp'" EXIT
  echo "Downloading Glide..."
  curl -fsSL "$from/latest.json" -o "$tmp/latest.json"
  curl -fL --progress-bar "$from/Glide-Mac.zip" -o "$tmp/Glide.zip"

  want="$(plutil -extract payload raw -o - "$tmp/latest.json" | plutil -extract files.darwin-arm64.sha512 raw -o - -)"
  got="$(shasum -a 512 "$tmp/Glide.zip" | cut -d' ' -f1)"
  [ -n "$want" ] && [ "$want" = "$got" ] || { echo "The download doesn't match the release, so nothing was installed. Please try again."; exit 1; }
  ditto -x -k "$tmp/Glide.zip" "$tmp/new"
  codesign --verify --deep --strict "$tmp/new/Glide.app"

  if pgrep -f "^$app/Contents/MacOS/Glide" >/dev/null; then
    echo "Closing Glide..."
    pkill -TERM -f "^$app/Contents/MacOS/Glide" || true
    while pgrep -f "^$app/Contents/MacOS/Glide" >/dev/null; do n=$((n+1)); [ $n -gt 100 ] && { echo "Glide is still open. Close it and run this again."; exit 1; }; sleep .1; done
    sleep 2 # if Glide was about to update itself, let that finish first
  fi

  mkdir -p "$dir"
  if [ -e "$app" ]; then mv "$app" "$tmp/old.app"; fi
  mv "$tmp/new/Glide.app" "$app" || { [ -e "$tmp/old.app" ] && mv "$tmp/old.app" "$app"; echo "Couldn't put Glide in $dir."; exit 1; }
  echo "Installed Glide in $dir. It updates itself from now on."
  [ -n "${GLIDE_QUIET:-}" ] || open "$app"
}

main
