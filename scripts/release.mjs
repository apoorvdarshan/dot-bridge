import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { json, nodeTests, release, run, sha, text, unpack } from "../../homebrew-tap/scripts/mac-release.mjs";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const zip = "dot-bridge-macos.zip";
const plist = path => text("plutil", "-extract", "CFBundleShortVersionString", "raw", path);
const scripts = ["server.mjs", "install-app.sh"];

await release({
  name: "dot-bridge", title: "dot-bridge", pkg: "dot-bridge", branch: "master", output: "build",
  generated: [],
  assets: (_, tgz) => [zip, tgz],

  validate(version) {
    const lock = json("package-lock.json");
    assert.equal(json("package.json").name, "dot-bridge");
    for (const pkg of [json("package.json"), lock, lock.packages[""]]) assert.equal(pkg.version, version);
    assert.equal(plist("app/Info.plist"), version);
    assert(readFileSync("server.mjs", "utf8").includes(`name: 'dot-bridge', version: '${version}'`),
      "Update the MCP server version");
  },

  test() {
    run("node", "--check", "server.mjs");
    run("zsh", "-n", "install-app.sh");
    nodeTests("test/local-approval.test.mjs");
  },

  build({ dir, version, dry }) {
    run("env", `APP_OUTPUT_DIR=${dir}`, "app/build.sh");
    const app = join(dir, "dot-bridge.app");
    assert.equal(plist(`${app}/Contents/Info.plist`), version);
    for (const arch of ["arm64", "x86_64"]) run("lipo", `${app}/Contents/MacOS/DotBridge`, "-verify_arch", arch);
    const stage = join(dir, "npm");
    mkdirSync(join(stage, "build"), { recursive: true });
    const archive = join(stage, "build", zip);
    const pack = () => run("ditto", "-c", "-k", "--keepParent", app, archive);
    const identity = process.env.DEVELOPER_ID_APPLICATION || "Developer ID Application";
    run("codesign", "--force", "--options", "runtime", "--timestamp", "--sign", identity, app);
    run("codesign", "--verify", "--deep", "--strict", "-R",
      '=anchor apple generic and certificate leaf[subject.OU] = "23RV7FYH36" and certificate leaf[field.1.2.840.113635.100.6.1.13] exists', app);
    if (!dry) {
      pack();
      run("bash", "scripts/notarize.sh", archive);
      run("xcrun", "stapler", "staple", app);
      run("xcrun", "stapler", "validate", app);
      run("spctl", "--assess", "--type", "execute", app);
      rmSync(archive);
    }
    run("codesign", "--verify", "--deep", "--strict", app);
    pack();
    copyFileSync(archive, join(dir, zip));
    for (const file of ["package.json", "README.md", ...scripts]) copyFileSync(file, join(stage, file));
    run("npm", "pack", stage, "--ignore-scripts", "--pack-destination", dir, "--silent");
  },

  checkPackage(file, version, digest) {
    const pkg = JSON.parse(unpack(file, "package.json"));
    assert.equal(pkg.name, "dot-bridge");
    assert.equal(pkg.version, version);
    assert.deepEqual(pkg.bin, json("package.json").bin);
    assert.equal(sha(unpack(file, `build/${zip}`)), digest, "Embedded app differs from GitHub");
    for (const script of scripts) {
      assert.equal(sha(unpack(file, script)), sha(readFileSync(script)), `Unexpected ${script}`);
    }
  },
});
