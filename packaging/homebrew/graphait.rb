cask "graphait" do
  version "0.4.1"
  sha256 "6944baa24c639abb66f85bba8826381bb0b07c4cb4fafa7b86fc69c4c9ce6c9a"

  url "https://github.com/kotek-7/graphait/releases/download/v#{version}/graphait-#{version}-universal.dmg"
  name "Graphait"
  desc "Graph-based workspace for coding agents"
  homepage "https://github.com/kotek-7/graphait"

  app "Graphait.app"
end
