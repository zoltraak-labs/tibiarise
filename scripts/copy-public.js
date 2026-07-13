const fs = require("node:fs");
const path = require("node:path");

function copyFolderSync(from, to) {
  if (!fs.existsSync(from)) return;
  if (!fs.existsSync(to)) {
    fs.mkdirSync(to, { recursive: true });
  }
  fs.readdirSync(from).forEach((element) => {
    const stat = fs.lstatSync(path.join(from, element));
    if (stat.isFile()) {
      fs.copyFileSync(path.join(from, element), path.join(to, element));
    } else if (stat.isDirectory()) {
      copyFolderSync(path.join(from, element), path.join(to, element));
    }
  });
}

const srcDir = path.join(__dirname, "../apps/web/public");
const destDir = path.join(__dirname, "../public");

console.log(`Copying public assets from ${srcDir} to ${destDir}...`);
copyFolderSync(srcDir, destDir);
console.log("Public assets copied successfully!");
