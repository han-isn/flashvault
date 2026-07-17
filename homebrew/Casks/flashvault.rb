cask "flashvault" do
  version "0.1.0"
  sha256 "488289aa0f5d6362ae413aff9f7aaa7d94816a798ce6e553b3667e20a9618f5b"

  url "https://github.com/han-isn/flashvault/releases/download/v#{version}/FlashVault-macOS.zip"
  name "FlashVault"
  desc "Local Flash game library — Flashpoint catalog + Ruffle"
  homepage "https://github.com/han-isn/flashvault"

  depends_on macos: :big_sur

  app "FlashVault.app"

  # Unsigned build: clear Gatekeeper quarantine after install.
  postflight do
    system_command "/usr/bin/xattr",
                   args: ["-cr", "#{appdir}/FlashVault.app"]
  end

  zap trash: [
    "~/Library/Application Support/FlashVault",
    "~/Library/Caches/com.flashvault.app",
    "~/Library/Preferences/com.flashvault.app.plist",
    "~/Library/WebKit/com.flashvault.app",
  ]
end
