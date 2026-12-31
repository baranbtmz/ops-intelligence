// Founder panel (admin.html). Company data is invented by scripts/qa/hq_seed.py.
import { test, expect } from '@playwright/test';

const PASSWORD = process.env.OPS_REVIEWER_PASSWORD || 'OpsQaLocalPass!2026';
const FOUNDER = 'qa-founder@ops-verify.local';
const REVIEWER = process.env.OPS_REVIEWER_EMAIL || 'qa-reviewer@ops-verify.local';
const PAGES = ['overview', 'growth', 'retention', 'revenue', 'ideal', 'market', 'scenarios', 'risks', 'ai', 'opshq', 'customers', 'stores', 'notify', 'feedback', 'system'];

test.skip(!/127\.0\.0\.1|localhost/.test(process.env.OPS_BASE_URL || '127.0.0.1'), 'needs the local harness: it signs in as founder');

async function signIn(page, email = FOUNDER) {
  await page.goto('/admin.html');
  await page.fill('#loginEmail', email);
  await page.fill('#loginPassword', PASSWORD);
  await page.click('#loginSubmitBtn');
  if (email === FOUNDER) await expect(page.locator('#hqMain')).toBeVisible();
}
const open = (page, tab) => page.evaluate((t) => { location.hash = t; }, tab);
// Records what the panel sends without letting it change the shared database.
async function capture(page, path, reply) {
  const sent = [];
  await page.route('**' + path, (r) => {
    if (r.request().method() !== 'POST') return r.continue();
    sent.push(r.request().postDataJSON());
    return r.fulfill({ json: reply, headers: { 'access-control-allow-origin': '*' } });
  });
  return sent;
}

test('a customer account is refused, sees no figures and keeps its own session', async ({ page }) => {
  await signIn(page, REVIEWER);
  await expect(page.locator('#gateNotice')).toContainText('kurucu hesabı değil');
  await expect(page.locator('#hqMain')).toBeHidden();
  expect(await page.locator('#tab-overview').innerHTML()).toBe('');
  await page.evaluate(() => localStorage.setItem('ops_token', 'x'.repeat(8)));
  await page.route('**/admin/customers', (r) => r.fulfill({ status: 403, json: { detail: 'no' }, headers: { 'access-control-allow-origin': '*' } }));
  await page.reload();
  await expect(page.locator('#gateNotice')).toContainText('kurucu hesabı değil');
  expect(await page.evaluate(() => localStorage.getItem('ops_token'))).toBe('xxxxxxxx');
});

for (const [width, theme] of [[1440, 'light'], [768, 'dark'], [390, 'light'], [320, 'dark']]) {
  test(`every page fits and stays error free at ${width}px, ${theme}`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.addInitScript((t) => localStorage.setItem('ops-theme', t), theme);
    await page.setViewportSize({ width, height: 900 });
    await signIn(page);
    for (const tab of PAGES) {
      await open(page, tab);
      await expect(page.locator(`#tab-${tab} h1`)).toBeVisible();
      await page.waitForTimeout(150);
      const wide = await page.evaluate(() => [...document.querySelectorAll('#hqMain *')].filter((e) => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.exp2-table-wrap, .exp2-subtabs')).map((e) => e.className));
      expect(wide, tab).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), tab).toBeLessThanOrEqual(0);
      const text = await page.locator(`#tab-${tab}`).innerText();
      expect(text, tab).not.toMatch(/undefined|NaN|\[object|null/);
    }
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  });
}

test('the overview states the measured result and every step opens its page', async ({ page }) => {
  await signIn(page);
  await expect(page.locator('#tab-overview h1')).toHaveText('8 ödeyen müşteri ayda 432 $ kazandırıyor');
  await expect(page.locator('.od-hero-next')).toContainText('1 iade talebi yanıt bekliyor');
  await page.locator('.hq-stairs .od-tower').last().click();
  await expect(page.locator('#tab-revenue h1')).toBeVisible();
  await page.goBack();
  await expect(page.locator('#tab-overview')).toBeVisible();
});

test('an empty company shows missing figures as missing', async ({ page }) => {
  await page.route('**/admin/customers', async (r) => r.fulfill({ response: await r.fetch({ url: 'http://127.0.0.1:18442/qa/hq-empty' }) }));
  await signIn(page);
  await expect(page.locator('#tab-overview h1')).toContainText('gelir şu an bilinmiyor');
  await expect(page.locator('.od-kpi').first()).toContainText('Veri yok');
  await open(page, 'scenarios');
  await expect(page.locator('#tab-scenarios')).toContainText('Uydurma bir oran kullanılmadı');
  await open(page, 'ai');
  await expect(page.locator('#tab-ai')).toContainText('Veri yok');
});

test('money and mass mail leave only after a confirmation', async ({ page }) => {
  await signIn(page);
  const refunds = await capture(page, '/admin/customers/refund-approve', { success: true, status: 'approved', refunded: false, amount: 0, currency: 'USD' });
  const mails = await capture(page, '/admin/customers/notify', { success: true, targeted: 24, sent: 24 });
  await open(page, 'revenue');
  await page.getByRole('button', { name: 'Onayla', exact: true }).click();
  await page.locator('#confirmDialog').getByRole('button', { name: 'Vazgeç' }).click();
  await page.getByRole('button', { name: 'Onayla', exact: true }).click();
  await page.keyboard.press('Escape');
  expect(refunds).toEqual([]);
  await page.getByRole('button', { name: 'Onayla', exact: true }).click();
  await page.click('#confirmYes');
  await expect(page.locator('#globalNotice')).toContainText('iade edilecek ödeme bulunamadı');
  expect(refunds).toHaveLength(1);
  await open(page, 'growth');
  await page.locator('[data-act="lever"][data-key="free_to_paid"]').click();
  await expect(page.locator('#notifySegment')).toHaveValue('free');
  await page.click('#notifySubmitBtn');
  await expect(page.locator('#confirmText')).toContainText('alıcı var');
  expect(mails).toEqual([]);
  await page.click('#confirmYes');
  await expect(page.locator('#notifyResult')).toContainText('24');
  expect(mails[0].segment).toBe('free');
});

test('customer drawer, search, costs and scenario work', async ({ page }) => {
  await signIn(page);
  const manage = await capture(page, '/admin/customers/manage', { success: true });
  await page.fill('#globalSearchInput', 'Lale');
  await expect(page.locator('#customersBody tbody tr')).toHaveCount(1);
  await page.locator('#customersBody [data-act="open"]').click();
  await page.locator('#customerDrawer [data-delta="10"]').click();
  await expect(page.locator('#drawerNotice')).toContainText('güncellendi');
  expect(manage[0]).toEqual({ email: 'musteri0@magaza-0.com.tr', bonus_delta: 10, request_id: expect.stringMatching(/^[0-9a-f-]{36}$/) });
  await page.locator('#toggleActiveBtn').click();
  await page.locator('#confirmDialog').getByRole('button', { name: 'Vazgeç' }).click();
  expect(manage).toHaveLength(1);
  await page.click('#closeDrawerBtn');
  await open(page, 'scenarios');
  await page.fill('#inMarketing', '200'); await page.fill('#inFixed', '100'); await page.fill('#inCash', '3000');
  await page.locator('#inputsForm button').click();
  await expect(page.locator('#inputsNote')).toHaveText('Tutarlar kaydedildi.');
  await expect(page.locator('#tab-scenarios')).toContainText('Gelir gideri karşılıyor');
  const before = await page.locator('#simOut .hq-big').innerText();
  await page.locator('[data-sim="fresh"]').fill('40');
  await expect(page.locator('#simOut .hq-big')).not.toHaveText(before);
  await expect(page.locator('#src-fresh')).toHaveText('Sizin denemeniz');
  const [file] = await Promise.all([page.waitForEvent('download'), open(page, 'customers').then(() => page.click('#exportCsvBtn'))]);
  expect(file.suggestedFilename()).toContain('ops-musteriler');
});

test('Circle reports, appeals and rewards are decided here, each after a confirmation', async ({ page }) => {
  // Other specs report content in the same database, so the count is compared with the server's answer.
  const [answer] = await Promise.all([page.waitForResponse('**/ops-hq/circle/queue'), signIn(page)]);
  const queue = await answer.json(), waiting = String(queue.reports.length + queue.appeals.length);
  expect(Number(waiting)).toBeGreaterThanOrEqual(5);
  await expect(page.locator('#navModCount')).toHaveText(waiting);
  await expect(page.locator('#tab-overview')).toContainText(waiting + ' Circle kararı sizi bekliyor');
  const moderate = await capture(page, '/ops-hq/circle/moderate', { success: true, status: 'removed' });
  const appeal = await capture(page, '/ops-hq/circle/appeal', { success: true, status: 'approved', paid: 5 });
  const reverse = await capture(page, '/ops-hq/circle/rewards/*/reverse', { success: true, status: 'reversed' });
  await open(page, 'feedback');
  const box = page.locator('#modBox'), dialog = page.locator('#confirmDialog'), done = page.locator('#globalNotice');
  const post = box.locator('.hq-case', { hasText: 'Takipçi satışı' });
  await expect(post).toContainText('3 üye şikâyet etti');
  await expect(post).toContainText('Kararınıza kadar gizli');
  await expect(box.locator('.hq-case', { hasText: 'En ucuz kargo' }).getByRole('button')).toHaveText(['Şikâyeti kapat']);
  expect(await box.innerHTML()).not.toContain('@magaza-');
  await expect(page.locator('#feedbackBody')).not.toContainText('İçerik Bildirimi');

  await post.getByRole('button', { name: 'Yayından kaldır' }).click();
  await dialog.getByRole('button', { name: 'Vazgeç' }).click();
  expect(moderate).toEqual([]);
  await post.getByRole('button', { name: 'Yayından kaldır' }).click();
  await page.fill('#confirmNote', 'Reklam');
  await page.click('#confirmYes');
  await expect(done).toContainText('yayından kaldırıldı');
  expect(moderate).toEqual([{ target_type: 'post', target_id: 'qa-post-ad', decision: 'remove', note: 'Reklam' }]);

  await box.getByRole('button', { name: 'İtirazı kabul et' }).click();
  await page.click('#confirmYes');
  await expect(done).toContainText('5 analiz hakkı eklendi');
  expect(appeal[0]).toMatchObject({ decision: 'approve', note: '' });

  await box.getByRole('button', { name: 'Geri al', exact: true }).first().click();
  await page.fill('#confirmNote', '  a  ');
  await page.click('#confirmYes');
  await expect(dialog).toBeVisible();
  await page.fill('#confirmNote', 'Kopya içerik');
  await page.click('#confirmYes');
  await expect(done).toContainText('Ödül geri alındı');
  expect(reverse).toEqual([{ note: 'Kopya içerik' }]);

  // A dialog that asks for no note must not keep the earlier rule.
  await open(page, 'revenue');
  await page.getByRole('button', { name: 'Onayla', exact: true }).click();
  await expect(page.locator('#confirmNoteField')).toBeHidden();
  await dialog.getByRole('button', { name: 'Vazgeç' }).click();
});

test('an unreadable Circle queue is said, not shown as empty', async ({ page }) => {
  await page.route('**/ops-hq/circle/queue', (r) => r.fulfill({ status: 503, json: { detail: 'x' }, headers: { 'access-control-allow-origin': '*' } }));
  await signIn(page);
  await expect(page.locator('#tab-overview')).toContainText('Circle şikâyetleri okunamadı');
  await open(page, 'feedback');
  await expect(page.locator('#modBox')).toContainText('okunamadı');
  await expect(page.locator('#modBox')).not.toContainText('Bekleyen şikâyet yok');
  await expect(page.locator('#navModCount')).toBeHidden();
});

test('who stays, what a customer is worth and the filters follow the recorded data', async ({ page }) => {
  await signIn(page);
  await open(page, 'retention');
  const box = page.locator('#tab-retention');
  await expect(box.locator('.hq-cohort tbody tr')).toHaveCount(6);
  await expect(box).toContainText('Son 30 günde 1 ödeyen müşteri ayrıldı');
  await expect(box).toContainText('7 gün sonra dönen');
  await box.locator('.hq-source summary').click();
  await expect(box.locator('.hq-source')).toContainText('Stripe abonelikleri');
  const mails = await capture(page, '/admin/customers/notify', { success: true, targeted: 13, sent: 13 });
  await box.getByRole('button', { name: 'E-postayı hazırla' }).click();
  await expect(page.locator('#notifySegment')).toHaveValue('inactive');
  await page.click('#notifySubmitBtn');
  await expect(page.locator('#confirmText')).toContainText('Yaklaşık 13 alıcı var.');
  await page.click('#confirmYes');
  await expect(page.locator('#notifyResult')).toContainText('13');
  expect(mails[0].segment).toBe('inactive');

  await open(page, 'growth');
  const steps = page.locator('.hq-steps b').first();
  await expect(steps).toHaveText('34');
  await page.getByRole('button', { name: 'Son 30 gün', exact: true }).click();
  await expect(steps).toHaveText('8');
  await page.getByRole('button', { name: 'Davetle gelenler' }).click();
  await expect(steps).not.toHaveText('8');
  await expect(page.getByRole('button', { name: 'Davetle gelenler' })).toHaveAttribute('aria-pressed', 'true');
  const visits = page.locator('.hq-panel', { hasText: 'Siteden kayda' }).locator('.hq-bar b').first(), month = Number(await visits.innerText());
  await Promise.all([page.waitForResponse('**/ops-hq/funnel?days=90'), page.getByRole('button', { name: '90 gün', exact: true }).click()]);
  await expect.poll(async () => Number(await visits.innerText())).toBeGreaterThan(month);
});

test('a reward pattern leads to the rewards behind it and takes nothing back by itself', async ({ page }) => {
  await signIn(page);
  await expect(page.locator('#tab-overview')).toContainText('ödül örüntüsüne bakılmalı');
  const reverse = await capture(page, '/ops-hq/circle/rewards/*/reverse', { success: true, status: 'reversed' });
  await open(page, 'feedback');
  const box = page.locator('#modBox'), pair = box.locator('.hq-case', { hasText: 'İki üye birbirine' });
  await expect(pair).toHaveCount(1);
  await expect(box).toContainText('kanıt değildir');
  const button = pair.getByRole('button').first(), member = (await button.innerText()).replace(' ödülleri', '');
  await button.click();
  const rows = box.locator('table').first().locator('tbody tr');
  for (const text of await rows.allInnerTexts()) expect(text).toContain(member);
  await rows.getByRole('button', { name: 'Geri al' }).first().click();
  await page.locator('#confirmDialog').getByRole('button', { name: 'Vazgeç' }).click();
  expect(reverse).toEqual([]);
  await box.getByRole('button', { name: 'Tüm üyeleri göster' }).click();
  await expect(box.getByRole('button', { name: 'Tüm üyeleri göster' })).toHaveCount(0);
});

test('without the visitor table the panel says its counter resets', async ({ page }) => {
  await page.route('**/ops-hq/funnel?**', async (r) => { const res = await r.fetch(), body = await res.json(); body.conversion_funnel.durable = false; await r.fulfill({ response: res, json: body }); });
  await signIn(page);
  await open(page, 'growth');
  await expect(page.locator('#tab-growth')).toContainText('Kalıcı sayaç tablosu veritabanına henüz eklenmedi');
});

test('goal, risks and campaigns can be recorded, and the page says what is missing', async ({ page }) => {
  await signIn(page);
  const posts = await capture(page, '/ops-hq/records/goal', { success: true, durable: true, record: {} });
  await open(page, 'scenarios');
  const goal = page.locator('form[data-record="goal"]');
  await goal.locator('[name="target_mrr_usd"]').fill('900'); await goal.locator('[name="by"]').fill('2027-06-30');
  await goal.getByRole('button').click();
  await expect(page.locator('#globalNotice')).toHaveText('Kaydedildi.');
  expect(posts).toEqual([{ target_mrr_usd: '900', by: '2027-06-30' }]);
  await expect(page.locator('#tab-scenarios')).toContainText('Brüt marj');

  await open(page, 'risks');
  const risk = page.locator('#risk-R-003');
  await risk.locator('summary').click();
  await risk.locator('[name="next_step"]').fill('Vergi ekranını <b>öne</b> çıkar');
  await risk.locator('[name="review_on"]').fill('2026-01-05');
  await risk.getByRole('button', { name: 'Kaydet' }).click();
  await expect(risk).toContainText('Sıradaki adım: Vergi ekranını <b>öne</b> çıkar');
  await expect(page.locator('#tab-risks .od-next')).toContainText('1 riskin kontrol günü geldi');

  await open(page, 'notify');
  const camp = page.locator('#camp-CAM-002');
  await camp.locator('summary').click();
  await camp.locator('[name="status"]').selectOption('Running');
  await camp.getByRole('button', { name: 'Kaydet' }).click();
  await expect(camp.locator('form [role="status"]')).toContainText('bütçe üst sınırı');
  for (const [name, text] of [['audience', 'Küçük Shopify mağazaları'], ['channel', 'Instagram'], ['hypothesis', 'Yirmi kişiden biri kayıt olur'], ['measure', 'Kayıt sayısı'], ['stop_rule', 'Üç kayıttan az'], ['budget_cap_usd', '50'], ['spent_usd', '60']]) await camp.locator(`[name="${name}"]`).fill(text);
  await camp.getByRole('button', { name: 'Kaydet' }).click();
  await expect(camp).toContainText('Bütçe sınırı aşıldı');
  await expect(camp).toContainText('Sürüyor');
  await expect(camp).toContainText('Bağlantıdan gelen: 0 ziyaret');
  await open(page, 'overview');
  await expect(page.locator('#tab-overview')).toContainText('1 kampanya bütçe sınırını aştı');
});

test('the market page tells what a vendor page states from what is not there', async ({ page }) => {
  await signIn(page);
  await open(page, 'market');
  const row = page.locator('#tab-market tr', { hasText: 'Vergi için ayrılacak tutar' });
  await expect(row.locator('td')).toHaveText([/Vergi/, 'Var', 'Sayfasında yok', 'Kısmen', 'Sayfasında yok', 'Sayfasında yok', 'Sayfasında yok']);
  await expect(page.locator('#tab-market')).toContainText('Shopify dışına açılmaya hazır mıyız');
  await expect(page.locator('#tab-market')).toContainText('Pazardaki mağaza sayısı kaynağıyla girilmedi');
});

test('a campaign link marks every step of the visit with the campaign, any other text is ignored', async ({ browser }) => {
  for (const [query, expected] of [['?k=CAM-101', /^CAM-101-[0-9a-f]+$/], ['?k=ali@example.com', /^s-[0-9a-f]+$/]]) {
    const page = await (await browser.newContext()).newPage();
    const sent = await capture(page, '/telemetry/funnel', { success: true });
    await page.goto('/index.html' + query);
    await expect.poll(() => sent.length).toBeGreaterThan(0);
    expect(sent[0].session_id).toMatch(expected);
    await page.context().close();
  }
});
