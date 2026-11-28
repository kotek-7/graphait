cask "graphait" do
  version "0.4.0"
  sha256 "0ce00e4038be7b444d1db537a6ffd6ff797c8c341386998d0c0c8cb75ca39e28"

  url "https://github.com/kotek-7/graphait/releases/download/v#{version}/graphait-#{version}-universal.dmg"
  name "Graphait"
  desc "Graph-based workspace for coding agents"
  homepage "https://github.com/kotek-7/graphait"

  app "Graphait.app"
end
