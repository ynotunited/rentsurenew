const fs = require("node:fs");

// iconv-lite 0.4.24 marks its Node stream helpers as unavailable for browser
// bundles. Wrangler's Workers bundle combines that browser condition with the
// Workers Node compatibility process version, which makes iconv-lite invoke an
// empty module during startup. Let Workers resolve these helpers through its
// Node compatibility layer instead.
const iconvPackagePath = require.resolve("iconv-lite/package.json");
const iconvPackage = JSON.parse(fs.readFileSync(iconvPackagePath, "utf8"));
const browserMappings = iconvPackage.browser;

if (browserMappings && typeof browserMappings === "object") {
  delete browserMappings["./lib/streams"];
  delete browserMappings["./lib/extend-node"];

  if (Object.keys(browserMappings).length === 0) {
    delete iconvPackage.browser;
  }

  fs.writeFileSync(iconvPackagePath, `${JSON.stringify(iconvPackage, null, 2)}\n`);
}
