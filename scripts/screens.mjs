import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
const dir = "../../05_Test/04_Test_Results/Screenshots/";
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const base = "http://localhost:3000";
const pg = await browser.newPage({ locale: "ko-KR" });
const issues = [],
  checks = [];
pg.on("pageerror", (e) => issues.push(e.message.slice(0, 130)));
pg.on("console", (m) => {
  if (m.type() === "error") issues.push(m.text().slice(0, 110));
});
try {
  const views = [
    ["01_home", "/"],
    ["02_login", "/login", "guest"],
    ["03_signup", "/signup", "guest"],
    ["04_notice", "/notices"],
    ["05_board", "/inquiry"],
    ["06_mysuni", "/mysuniqna"],
    ["07_academy", "/siteqna"],
    ["08_detail", "detail"],
    ["09_write", "/posts/new"],
    ["10_faq", "/faq"],
    ["11_mine", "/my-posts"],
    ["12_admin", "/admin", "owner"],
    ["13_members", "/admin/members", "owner"],
    ["14_cases", "/admin/posts", "owner"],
    ["15_settings", "/admin/settings", "owner"],
    ["18_account", "/account"],
  ];
  let detail = "";
  for (const width of [1440, 390, 360, 768, 1024]) {
    await pg.setViewportSize({ width, height: width < 500 ? 844 : 960 });
    for (const [name, page, role = "student"] of views) {
      await pg.context().addCookies([{ name: "demo", value: role, url: base }]);
      const response = await pg.goto(
        base + (page === "detail" ? detail : page),
        { waitUntil: "domcontentloaded", timeout: 90000 },
      );
      await pg.waitForSelector("main", { timeout: 15000 });
      await pg.evaluate(() => document.fonts.ready);
      await pg.waitForTimeout(120);
      if (page === "/")
        detail = await pg
          .locator(".postline")
          .first()
          .getAttribute("href", { timeout: 6000 });
      const check = await pg.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > innerWidth,
        heading: document.querySelector("h1")?.textContent,
        clip: [
          ...document.querySelectorAll(
            "button,select,h1,h2,label,.btn,.member,.card",
          ),
        ]
          .filter((el) => el.offsetWidth && el.scrollWidth > el.clientWidth + 3)
          .map((el) => el.tagName + " " + el.innerText?.slice(0, 14)),
      }));
      checks.push({ width, page: name, status: response.status(), ...check });
      if (
        !response.ok() ||
        check.overflow ||
        !check.heading ||
        check.heading.includes("열 수 없") ||
        check.clip.length
      )
        console.log(width, name, check);
      const path =
        width === 1440
          ? name
          : width === 390
            ? {
                "01_home": "16_mobile_home",
                "09_write": "17_mobile_write",
                "13_members": "19_mobile_members",
              }[name]
            : null;
      if (path)
        await pg.screenshot({
          path: dir + path + ".png",
          fullPage: true,
          animations: "disabled",
        });
      if (page === "/" && width < 1000) {
        await pg.locator(".menu-icon").click();
        await pg.locator(".visible-menu").waitFor({ timeout: 3000 });
      }
    }
    console.log("checked", width);
  }
} finally {
  writeFileSync(
    dir + "../browser.json",
    JSON.stringify({ checks, issues }, null, 2),
  );
  console.log(checks.length, issues.slice(0, 4));
  await browser.close();
}
