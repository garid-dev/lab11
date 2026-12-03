// Тестийн жагсаалтыг хөтөч дээр ажиллуулж үр дүнг харуулна.
export async function runSuite(cases) {
  const list = document.getElementById("results");
  const summary = document.getElementById("summary");
  let passed = 0;

  for (const [name, fn] of cases) {
    const item = document.createElement("li");
    try {
      await fn();
      passed += 1;
      item.className = "pass";
      item.textContent = `✓ ${name}`;
    } catch (error) {
      item.className = "fail";
      item.textContent = `✗ ${name} — ${error.message}`;
    }
    list.append(item);
  }

  const failed = cases.length - passed;
  summary.textContent = `RESULT: ${passed}/${cases.length} амжилттай${failed ? `, ${failed} алдаатай` : ""}`;
  summary.className = failed ? "fail" : "pass";
  document.body.dataset.done = failed ? "fail" : "pass";
}
