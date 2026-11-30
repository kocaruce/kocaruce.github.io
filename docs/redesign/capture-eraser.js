// AI 지우개 편집 화면 캡처: 로그인은 스텁으로 대체하고 사진을 끌어다 놓은 뒤 조금 칠한다.
const puppeteer = require("puppeteer-core");
(async () => {
  const b = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: "new" });
  const p = await b.newPage();
  await p.setViewport({ width: 768, height: 1024, deviceScaleFactor: 2 });
  await p.setRequestInterception(true);
  p.on("request", (r) => {
    const u = r.url();
    if (u.includes("/js/firebase-config.js")) return r.respond({ contentType: "text/javascript", body: "window.AUTH_ENABLED=true;" });
    if (u.includes("/js/auth.js")) return r.respond({ contentType: "text/javascript", body: "window.watchAuth=(cb)=>cb({uid:'capture'});window.AUTH_READY=true;" });
    r.continue();
  });
  await p.goto("http://localhost:8766/tools/magic-eraser.html", { waitUntil: "networkidle0" });
  await p.addStyleTag({ content: "#mode-gen small{display:none}" });
  await p.evaluate(async () => {
    const blob = await (await fetch("/docs/redesign/sample-playground.jpg")).blob();
    const dt = new DataTransfer(); dt.items.add(new File([blob], "playground.jpg", { type: "image/jpeg" }));
    dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
  });
  await new Promise((r) => setTimeout(r, 1200));
  const box = await (await p.$("#mask")).boundingBox();
  console.log("gate hidden:", await p.$eval("#gate", (e) => e.hidden), "editor hidden:", await p.$eval("#editor", (e) => e.hidden), box);
  if (box) {
    const P = (fx, fy) => [box.x + box.width * fx, box.y + box.height * fy];
    const path = [[0.20,0.36],[0.26,0.33],[0.25,0.39],[0.21,0.41],[0.27,0.42],[0.23,0.37]];
    await p.mouse.move(...P(...path[0])); await p.mouse.down();
    for (const q of path.slice(1)) await p.mouse.move(...P(...q), { steps: 8 });
    await p.mouse.up(); await p.mouse.move(5, 5);
  }
  await new Promise((r) => setTimeout(r, 400));
  await p.screenshot({ path: process.argv[2], type: "png" });
  await b.close();
})();
