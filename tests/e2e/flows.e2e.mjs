// Real flows in a real browser against the real API (in-memory database).
// Runs in order; the last test sets a PIN, so it stays last.
import { test, expect } from "@playwright/test";

test.describe.configure({ mode: "serial" });

test.beforeEach(async ({ page }) => {
  await page.goto("/me");
  await page.evaluate(() => localStorage.setItem("welcomed_v1", "1"));
});

async function typeAmount(page, digits) {
  for (const d of digits) await page.getByRole("button", { name: d, exact: true }).click();
}

test("quick-add logs an expense and warns about a likely duplicate", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add an expense" }).click();
  await typeAmount(page, "250");
  await page.getByRole("radio", { name: /Food/ }).click();
  await page.getByPlaceholder(/Note \(optional\)/).fill("Swiggy dinner");
  await page.getByRole("button", { name: /Save ₹250/ }).click();
  await expect(page.getByText(/Swiggy dinner · ₹250 logged/)).toBeVisible();

  await page.getByRole("button", { name: "Add an expense" }).click();
  await typeAmount(page, "250");
  await page.getByRole("radio", { name: /Food/ }).click();
  await page.getByPlaceholder(/Note \(optional\)/).fill("swiggy order");
  await page.getByRole("button", { name: /Save ₹250/ }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Looks like you already logged" })).toBeVisible();
  await page.getByRole("button", { name: /Save ₹250/ }).click(); // second tap saves anyway
  await expect(page.getByText(/swiggy order · ₹250 logged/)).toBeVisible();
});

test("a credit card's secrets are sealed and only shown with the passphrase", async ({ page }) => {
  await page.goto("/accounts");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("radio", { name: /Credit card/ }).click();
  await page.getByPlaceholder(/Card name/).fill("HDFC Millennia");
  await page.getByRole("button", { name: /Add secret details/ }).click();
  await page.getByRole("textbox", { name: "Card number" }).fill("4111 1111 1111 1111");
  await page.getByLabel("CVV").fill("123");
  await page.getByLabel("ATM / card PIN").fill("4321");
  await page.getByLabel(/Vault passphrase/).fill("correct horse");
  await page.getByLabel("Type the passphrase again").fill("correct horse");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("HDFC Millennia", { exact: true })).toBeVisible();
  await expect(page.getByText("•••• 1111")).toBeVisible(); // last 4 filled from the number

  // What the server stored is ciphertext.
  const stored = await page.evaluate(async () => (await (await fetch("/api/data?type=accounts")).json()).accounts[0].vault);
  expect(stored).not.toContain("4111");
  expect(stored).not.toContain("4321");

  await page.getByRole("button", { name: /Show card details/ }).click();
  await page.getByPlaceholder("Vault passphrase").fill("wrong one");
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await expect(page.getByText("Wrong passphrase.")).toBeVisible();
  await page.getByPlaceholder("Vault passphrase").fill("correct horse");
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await expect(page.getByText("4111 1111 1111 1111")).toBeVisible();
  await expect(page.getByText(/Hides in \d+s/)).toBeVisible();

  // A second card with a different passphrase is refused.
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("radio", { name: /Credit card/ }).click();
  await page.getByPlaceholder(/Card name/).fill("Axis Ace");
  await page.getByRole("button", { name: /Add secret details/ }).click();
  await page.getByRole("textbox", { name: "Card number" }).fill("5500 0000 0000 0004");
  await page.getByLabel(/Vault passphrase/).fill("another phrase");
  await page.getByLabel("Type the passphrase again").fill("another phrase");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/isn't the vault passphrase you used before/)).toBeVisible();
});

test("habits: create one and check in today", async ({ page }) => {
  await page.goto("/habits");
  await page.getByRole("button", { name: "New" }).click();
  await page.getByRole("button", { name: /Walk 30 minutes/ }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: /Walk 30 minutes: mark done today/ }).click();
  await expect(page.getByText(/🔥 1-day streak/)).toBeVisible();
  await expect(page.getByText("1 of 1 done today")).toBeVisible();
});

test("diet: log an Indian dish and see today's totals", async ({ page }) => {
  await page.goto("/diet");
  await page.getByPlaceholder(/Search: roti/).fill("masala dosa");
  await page.getByRole("button", { name: "+1" }).first().click();
  await expect(page.getByText("330 / ")).toBeVisible();
  await page.getByRole("button", { name: "7-day plan" }).click();
  await expect(page.getByText(/kcal · \d+ g protein/).first()).toBeVisible();
  await page.getByRole("button", { name: "Shopping list" }).click();
  await expect(page.getByText("About this week")).toBeVisible();
});

// A tiny real PDF with statement lines (Helvetica text, one line each).
function statementPdf(lines) {
  const esc = (t) => t.replace(/[\\()]/g, (c) => `\\${c}`);
  const stream = `BT /F1 10 Tf 40 800 Td 14 TL\n${lines.map((l) => `(${esc(l)}) Tj T*`).join("\n")}\nET`;
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let out = "%PDF-1.4\n";
  const offsets = [];
  objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, "latin1");
}

test("statement import reads a PDF on the phone and imports the ticked rows", async ({ page }) => {
  await page.goto("/import");
  const pdf = statementPdf([
    "Date Narration Value Dt Withdrawal Deposit Balance",
    "01/11/26 UPI-ZOMATO-ORDER 01/11/26 450.00 49,550.00",
    "02/11/26 NEFT SALARY ACME 02/11/26 75,000.00 1,24,550.00",
  ]);
  await page.locator('input[type="file"]').setInputFiles({ name: "statement.pdf", mimeType: "application/pdf", buffer: pdf });
  await expect(page.getByText("UPI-ZOMATO-ORDER")).toBeVisible();
  await expect(page.getByText("NEFT SALARY ACME")).toBeVisible();
  await expect(page.getByText("+₹75,000")).toBeVisible();
  await page.getByRole("button", { name: /Import 2 rows/ }).click();
  await expect(page.getByText(/1 expense and 1 money-in added/)).toBeVisible();
});

test("goals and grocery list", async ({ page }) => {
  await page.goto("/goals");
  await page.getByRole("button", { name: "New" }).click();
  await page.getByRole("button", { name: /Anything else/ }).click();
  await page.getByPlaceholder(/Read 12 books/).fill("Read 12 books");
  await page.getByLabel(/^Target/).fill("12");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: /^\+1/ }).click();
  await expect(page.getByText(/^1 of 12/)).toBeVisible();

  await page.goto("/household");
  await page.getByRole("button", { name: /Grocery/ }).click();
  await page.getByPlaceholder("Add: milk, 2 L").fill("Milk, 2 L");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Milk")).toBeVisible();
  await page.getByRole("checkbox", { name: "Bought Milk" }).check();
  await expect(page.getByRole("button", { name: "Clear bought" })).toBeVisible();
});

test("movie corner: import, rank, stub, and the settings group", async ({ page }) => {
  await page.goto("/movie-corner");
  await page.getByRole("tab", { name: /Import/ }).click();
  const csv = "Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2026-01-03,Alpha,2020,x,4,,,2026-01-02\n2026-01-04,Beta,2021,y,4,,,2026-01-03\n";
  await page.locator('input[type="file"]').setInputFiles({ name: "diary.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await page.getByRole("button", { name: "Import 2 films" }).click();
  await expect(page.getByText("Added 2.")).toBeVisible();

  await page.getByRole("tab", { name: /Ranking/ }).click();
  await page.getByRole("button", { name: "Beta was better" }).click();
  await expect(page.getByText("1 match played")).toBeVisible();
  await expect(page.getByRole("listitem").first()).toContainText("Beta");

  await page.getByRole("tab", { name: /Stubs/ }).click();
  await page.getByRole("button", { name: "Add stub" }).click();
  await page.getByLabel("Stub movie").fill("Alpha");
  await page.getByLabel("Seat", { exact: true }).fill("H12");
  await page.locator('input[type="file"]').setInputFiles({ name: "t.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") });
  await expect(page.getByText("Photo added ✓")).toBeVisible();
  await page.getByRole("button", { name: "Save stub" }).click();
  await expect(page.getByRole("img", { name: "Ticket for Alpha" })).toBeVisible();

  await page.goto("/movies?tab=stats");
  const heat = page.getByRole("region", { name: "Watch heatmap" });
  await heat.getByLabel("Year").selectOption("2026");
  await expect(heat.getByText(/2 in 2026/)).toBeVisible();
  await page.getByRole("button", { name: "Compare a pass" }).click();
  await page.getByLabel("Pass name").fill("Test pass");
  await page.getByLabel("Price a month").fill("400");
  await page.getByLabel("Tickets a month").fill("4");
  await page.getByRole("button", { name: "Check it" }).click();
  await expect(page.getByText(/No theatre visits it would cover/)).toBeVisible();

  await page.goto("/movies?tab=discover");
  await page.getByRole("button", { name: "Find films" }).click();
  await expect(page.getByText(/needs the TMDB key/)).toBeVisible(); // no key in tests

  // The sources list has its own group, not hidden inside Backup.
  await page.goto("/settings");
  await page.getByText("🎬 Movie data sources").click();
  await expect(page.getByText("Wikipedia + Wikidata")).toBeVisible();
});

test("motivation: tasks, skip jar, rewards, letter, focus, goal date", async ({ page }) => {
  await page.goto("/motivation");
  for (const t of ["Gym", "Call home", "Read"]) {
    await page.getByLabel("New task").fill(t);
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("checkbox", { name: t })).toBeVisible();
  }
  await expect(page.getByLabel("New task")).toHaveCount(0); // three at most
  await page.getByText("Gym", { exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Gym" })).toBeChecked();
  await expect(page.getByText("score so far")).toBeVisible();

  await page.getByRole("tab", { name: /Rewards/ }).click();
  await page.getByRole("button", { name: "I skipped something" }).click();
  await page.getByLabel("What I skipped").fill("Shoes");
  await page.getByLabel("Amount skipped").fill("2500");
  await page.getByRole("button", { name: "Add to jar" }).click();
  await expect(page.getByText("₹2,500 not yet moved")).toBeVisible();
  await page.getByRole("button", { name: "Add a reward" }).click();
  await page.getByLabel("Reward", { exact: true }).fill("Dessert");
  await page.getByLabel("Coins", { exact: true }).last().fill("2");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Get it · 2" }).click();
  await expect(page.getByText(/2 spent/)).toBeVisible();
  await page.reload();

  await page.getByRole("tab", { name: /Progress/ }).click();
  await page.getByRole("button", { name: "Write a letter" }).click();
  await page.getByLabel("Letter title").fill("Open me");
  await page.getByLabel("Letter", { exact: true }).fill("secret words");
  await page.getByLabel("Open on").fill("2099-01-01");
  await page.getByRole("button", { name: "Seal it" }).click();
  await expect(page.getByText(/🔒 Open me/)).toBeVisible();
  const raw = await page.evaluate(async () => (await fetch("/api/data?type=life&kinds=letter")).text());
  expect(raw).not.toContain("secret words");

  await page.getByRole("tab", { name: /Focus/ }).click();
  await page.getByRole("button", { name: /Just start/ }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.evaluate(() => { const t = JSON.parse(localStorage.getItem("focus_timer_v1")); localStorage.setItem("focus_timer_v1", JSON.stringify({ ...t, end: Date.now() - 1 })); });
  await page.goto("/motivation?tab=focus");
  await expect(page.getByText(/5 minutes this week/)).toBeVisible();

  await page.getByRole("tab", { name: /Together/ }).click();
  await page.getByRole("button", { name: "Make a promise" }).click();
  await page.getByLabel("Promise", { exact: true }).fill("Run on Sunday");
  await page.getByLabel("Promise to").fill("Ravi");
  await page.getByLabel("By", { exact: true }).fill("2099-01-01");
  await page.getByRole("button", { name: "Promise", exact: true }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "I missed it" }).click();
  await expect(page.getByText(/❌ Run on Sunday/)).toBeVisible();
  await page.goto("/ious");
  await expect(page.getByText("Ravi").first()).toBeVisible();

  await page.goto("/habits");
  await page.getByRole("button", { name: "Edit habit" }).first().click();
  await page.getByPlaceholder(/Walk to the gate/).fill("One minute");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/streak freeze/)).toBeVisible();
  await page.goto("/wishlist");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByPlaceholder(/Noise-cancelling/).fill("Headphones");
  await page.getByLabel("Unlock by doing").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/🔒 \d+ of 10/)).toBeVisible();
});

test("review studio: brand, card, caption, credits, commercial mode, press kit", async ({ page }) => {
  await page.goto("/review-studio");
  await page.getByRole("tab", { name: /Brand/ }).click();
  await page.getByLabel("Instagram handle").fill("tejareviews");
  await page.getByRole("button", { name: "Save brand" }).click();
  await expect(page.getByText("Brand saved")).toBeVisible();

  await page.getByRole("tab", { name: /Press kit/ }).click();
  await page.getByRole("button", { name: "Add an image" }).click();
  await page.getByLabel("Film").fill("Alpha");
  await page.locator('input[type="file"]').setInputFiles({ name: "p.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") });
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeDisabled(); // who gave permission is required
  await page.getByLabel("Permission from").fill("Alpha PR team");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/from Alpha PR team/)).toBeVisible();

  await page.getByRole("tab", { name: /Posts/ }).click();
  await page.getByRole("button", { name: "New post" }).click();
  await page.getByRole("combobox", { name: "Film" }).fill("Alpha");
  await page.getByRole("radio", { name: /Wait for OTT/ }).click();
  await page.getByLabel("Score").fill("7");
  await page.getByLabel("What works").fill("Music\nLead pair");
  await page.getByRole("radio", { name: /Carousel/ }).click();
  await expect(page.getByRole("img", { name: /Card 1 of 3/ })).toBeVisible();
  await expect(page.getByLabel("Caption text")).toHaveValue(/⏳ Alpha: you can wait for OTT\.[\s\S]*• Lead pair[\s\S]*#OTTRelease/);
  await page.getByRole("radio", { name: "తెలుగు" }).click();
  await expect(page.getByLabel("Caption text")).toHaveValue(/OTT వరకు ఆగొచ్చు/);

  await page.getByRole("radio", { name: "Press kit image" }).click();
  await page.getByLabel("Press image").selectOption({ label: "Alpha · from Alpha PR team" });
  await expect(page.getByText("Credit on the card: Image courtesy Alpha PR team")).toBeVisible();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Draft saved")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByText("1 drafts", { exact: false })).toBeVisible();

  // Commercial mode turns the poster style off.
  await page.getByRole("tab", { name: /Brand/ }).click();
  await page.getByRole("checkbox", { name: /Commercial mode/ }).check();
  await page.getByRole("button", { name: "Save brand" }).click();
  await page.getByRole("tab", { name: /Posts/ }).click();
  await expect(page.getByText(/Commercial mode is on/)).toBeVisible();
  await page.getByRole("button", { name: "Edit Alpha" }).click();
  await expect(page.getByRole("radio", { name: "Poster", exact: true })).toBeDisabled();
  await expect(page.getByRole("radio", { name: "Full poster" })).toBeDisabled();
  await page.getByRole("button", { name: "Back" }).click();

  // Plan: an idea becomes a top-list post; Business: income shows on the Tax page.
  await page.getByRole("tab", { name: /Plan/ }).click();
  await page.getByLabel("New idea").fill("Top 3 comfort films");
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  await page.getByRole("button", { name: "Make it" }).click();
  await page.getByLabel("Items").fill("Alpha | warm | 9\nBeta\nGamma");
  await page.getByRole("checkbox", { name: /Paid or sponsored/ }).check();
  await page.getByLabel("Paid by").fill("SnackCo");
  await expect(page.getByLabel("Caption text")).toHaveValue(/^#ad · Paid partnership with SnackCo[\s\S]*🏆 Top 3 comfort films[\s\S]*1\. Alpha \(9\/10\) — warm/);
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.getByRole("button", { name: "Back" }).click();

  await page.getByRole("tab", { name: /Business/ }).click();
  await page.getByRole("button", { name: "Add income or cost" }).click();
  await page.getByLabel("What", { exact: true }).fill("SnackCo post");
  await page.getByLabel("Amount", { exact: true }).fill("4000");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("SnackCo post")).toBeVisible();
  await page.goto("/tax");
  await expect(page.getByText(/profit ₹4,000/)).toBeVisible();

  await page.goto("/review-studio");
  await page.getByRole("tab", { name: /Community/ }).click();
  await page.getByLabel("Entries").fill("@ravi nice\n@ravi again\n@priya yes");
  await expect(page.getByRole("button", { name: "Draw from 2 people" })).toBeVisible();
  await page.getByRole("button", { name: "Draw from 2 people" }).click();
  await expect(page.getByRole("status")).toContainText(/@(ravi|priya)/);
  await page.getByRole("tab", { name: /Stats/ }).click();
  await expect(page.getByText(/Not connected/)).toBeVisible();
});

test("channel extras: formats, hooks, hashtag sets, Reel, rhythm, public page, collabs", async ({ page }) => {
  await page.goto("/review-studio?tab=brand");
  await page.getByLabel("Posts a week").fill("2");
  await page.getByLabel("Format mix").fill("review=60, list=20");
  await page.getByRole("checkbox", { name: /Link-in-bio page/ }).check();
  await page.getByRole("checkbox", { name: /Media kit for brands/ }).check();
  await page.getByLabel("Bio", { exact: true }).fill("Honest Telugu film reviews");
  await page.getByLabel("Links", { exact: true }).fill("YouTube | https://youtube.com/@teja");
  await page.getByRole("button", { name: "Save brand" }).click();
  await expect(page.getByText("Brand saved")).toBeVisible();
  await expect(page.getByText(/\/c\/tejareviews · /)).toBeVisible();
  await page.getByRole("button", { name: "New set" }).click();
  await page.getByLabel("Set name").fill("Telugu");
  await page.getByRole("textbox", { name: "Hashtags" }).fill("#TeluguMovies tollywood");
  await page.getByRole("button", { name: "Save set" }).click();
  await expect(page.getByText("#TeluguMovies #tollywood")).toBeVisible();

  // A review with a breakdown and a spoiler: two more slides; hook and hashtag set in the caption.
  await page.getByRole("tab", { name: /Posts/ }).click();
  await page.getByRole("button", { name: "New post" }).click();
  await page.getByRole("combobox", { name: "Film" }).fill("Delta");
  await page.getByRole("radio", { name: /Carousel/ }).click();
  await page.getByRole("button", { name: /Score breakdown, halves/ }).click();
  await page.getByLabel("Music / BGM score").fill("9");
  await page.getByLabel("Spoiler", { exact: true }).fill("The twist is the twin.");
  await expect(page.getByRole("img", { name: /Card 1 of 5/ })).toBeVisible();
  await page.getByRole("button", { name: /3 things nobody tells you about Delta/ }).click();
  await page.getByRole("radio", { name: "#Telugu" }).click();
  await expect(page.getByLabel("Caption text")).toHaveValue(/^3 things nobody tells you about Delta[\s\S]*Spoilers on the last slides[\s\S]*#TeluguMovies #tollywood$/);
  await page.getByRole("button", { name: "WhatsApp channel" }).click();
  await page.getByRole("button", { name: /Make a Reel/ }).click();
  await expect(page.getByLabel("Reel preview")).toBeVisible({ timeout: 30000 });
  await page.getByRole("checkbox", { name: "Posted on Instagram" }).check();
  await page.getByRole("checkbox", { name: "Show on my bio page" }).check();
  await expect(page.getByText("On your bio page")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();

  // Newer formats draw their own cards.
  await page.getByRole("button", { name: "New post" }).click();
  await page.getByRole("radio", { name: /Rating breakdown/ }).click();
  await page.getByRole("combobox", { name: "Film" }).fill("Echo");
  await page.getByLabel("Story score").fill("8");
  await expect(page.getByLabel("Caption text")).toHaveValue(/📊 Echo[\s\S]*• Story: 8\/10/);
  await page.getByRole("radio", { name: /If you liked/ }).click();
  await page.getByLabel("Items").fill("Alpha | Beta | same vibe");
  await expect(page.getByLabel("Caption text")).toHaveValue(/• Alpha → Beta \(same vibe\)/);
  await page.getByRole("radio", { name: /Release countdown/ }).click();
  await page.getByLabel("Release date").fill("2099-01-01");
  await expect(page.getByLabel("Caption text")).toHaveValue(/days to go/);
  await page.getByRole("radio", { name: /Interval report/ }).click();
  await page.getByLabel("First half").fill("7");
  await page.getByRole("button", { name: /Start the full review/ }).click();
  await expect(page.getByText("New post")).toBeVisible();
  await expect(page.getByLabel("Caption text")).toHaveValue(/First half: 7\/10/);
  await page.getByRole("button", { name: "Back" }).click();

  // Plan shows the streak and mix; Stats shows scoring habits.
  await page.getByRole("tab", { name: /Plan/ }).click();
  await expect(page.getByLabel("Rhythm")).toContainText(/This week: 1\/2/);
  await page.getByRole("tab", { name: /Stats/ }).click();
  await expect(page.getByLabel("Scoring habits")).toBeVisible();

  // Business: a collab and the media kit link.
  await page.getByRole("tab", { name: /Business/ }).click();
  await page.getByRole("button", { name: "Add a creator" }).click();
  await page.getByLabel("Creator handle").fill("@moviebuff");
  await page.getByLabel("Collab idea").fill("Same film, two verdicts");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("@moviebuff")).toBeVisible();
  await expect(page.getByLabel("Media kit").getByRole("link", { name: "Open" })).toHaveAttribute("href", "/c/tejareviews/kit");

  // The public page: no PIN, only the post marked public, and a request form.
  const pub = await page.context().browser().newContext();
  const p2 = await pub.newPage();
  await p2.goto(new URL("/c/tejareviews", page.url()).href);
  await expect(p2.getByRole("heading", { name: "@tejareviews" })).toBeVisible();
  await expect(p2.getByText("Delta")).toBeVisible();
  await expect(p2.getByText("Alpha", { exact: true })).toHaveCount(0);
  await expect(p2.getByRole("link", { name: "YouTube" })).toBeVisible();
  await p2.getByLabel("Film").fill("Foxtrot");
  await p2.getByRole("button", { name: "Send" }).click();
  await expect(p2.getByRole("status")).toHaveText(/Added to the list/);
  await p2.getByRole("link", { name: /media kit/ }).click();
  await expect(p2.getByText("Media kit", { exact: true })).toBeVisible();
  await pub.close();
  await page.goto("/review-studio?tab=plan");
  await expect(page.getByText("Foxtrot")).toBeVisible();
});

test("language: Telugu labels on the bottom bar and Me", async ({ page }) => {
  await page.goto("/settings");
  await page.getByText("🎨 Appearance").click();
  await page.getByRole("button", { name: "తెలుగు" }).click();
  await page.goto("/me");
  await expect(page.getByRole("navigation", { name: "Main" }).getByText("హోమ్")).toBeVisible();
  await expect(page.getByText("అలవాట్లు")).toBeVisible();
  await page.evaluate(() => localStorage.setItem("app_lang", "en"));
});

test("emergency card shows on the lock screen without the PIN", async ({ page }) => {
  await page.goto("/medical");
  await page.getByRole("button", { name: /Emergency card/ }).click();
  await page.getByLabel("Name").fill("Sai");
  await page.getByLabel("Blood group").fill("O+");
  await page.getByLabel("Emergency contact").fill("Amma");
  await page.getByLabel("Their phone").first().fill("9876543210");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/Emergency card saved/)).toBeVisible();

  // Lock the app with a PIN, then come back.
  await page.evaluate(async () => {
    await fetch("/api/data", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "set-pin", pin: "1234" }) });
    await fetch("/api/data", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "logout" }) });
    localStorage.removeItem("unlock_session_v1");
    sessionStorage.clear();
  });
  await page.context().clearCookies();
  await page.goto("/");
  await expect(page.getByText("Enter your PIN")).toBeVisible();
  await page.getByRole("button", { name: /Emergency info/ }).click();
  await expect(page.getByRole("dialog", { name: "Emergency information" })).toBeVisible();
  await expect(page.getByText("O+")).toBeVisible();
  await expect(page.getByText("📞 9876543210")).toBeVisible();
});
