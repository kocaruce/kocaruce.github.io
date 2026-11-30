// docs/redesign/og.html → 지정한 경로(보통 assets/og-image.png)
// 로컬 미리보기 서버가 8766에서 떠 있어야 하고, puppeteer-core가 설치된 곳을 NODE_PATH로 알려 준다.
// 예) NODE_PATH=/어딘가/node_modules node docs/redesign/capture-og.js assets/og-image.png
const puppeteer = require("puppeteer-core");
(async () => {
  const b = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: "new" });
  const p = await b.newPage();
  await p.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
  await p.goto("http://localhost:8766/docs/redesign/og.html", { waitUntil: "networkidle0" });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: process.argv[2], type: "png" });
  await b.close();
})();
