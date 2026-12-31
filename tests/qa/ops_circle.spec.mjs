import { test, expect } from '@playwright/test';

// #19: OPS Circle, used the way a member uses it. Every step is a real press on a real button.
const BASE_URL = process.env.OPS_BASE_URL || 'http://127.0.0.1:18441';
const API_BASE = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
const LIVE_API = 'https://ops-intelligence-production.up.railway.app';
const PASSWORD = process.env.OPS_REVIEWER_PASSWORD || 'OpsQaLocalPass!2026';

test.skip(!/127\.0\.0\.1|localhost/.test(API_BASE), 'Runs against the isolated harness only.');

async function open(browser, { width = 1440, lang = 'tr', theme = 'light', email = '' } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 850 }, hasTouch: width < 800,
    // In WebKit, requests that pass a service worker escape the rerouting below and would reach the live API.
    serviceWorkers: process.env.OPS_BROWSER === 'webkit' ? 'block' : 'allow' });
  await context.addInitScript(([l, th]) => { if (!localStorage.getItem('ops-language')) localStorage.setItem('ops-language', l); localStorage.setItem('ops-theme', th); }, [lang, theme]);
  const visitor = `10.${Math.random().toString().slice(2, 5)}.${Date.now() % 1000}.1`; // each browser is its own visitor for the hourly demo limit
  await context.route('https://fonts.g*/**', (r) => r.abort());
  await context.route(`${LIVE_API}/**`, async (route) => {
    const res = await route.fetch({ url: route.request().url().replace(LIVE_API, API_BASE), headers: { ...route.request().headers(), 'x-forwarded-for': visitor } });
    await route.fulfill({ response: res }).catch(() => {});
  });
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (e) => { if (!e.message.startsWith('App Bridge Next:')) page.errors.push(e.message); });
  if (email) {
    await page.goto(`${BASE_URL}/app.html?auth=login`, { waitUntil: 'domcontentloaded' });
    await page.fill('#ops-form-login input[name="email"]', email);
    await page.fill('#ops-form-login input[name="password"]', PASSWORD);
    await page.click('#ops-form-login .ops-auth-submit');
  } else {
    await page.goto(`${BASE_URL}/app.html?demo=1`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#exp2-demo-reset-btn', { timeout: 20_000 });
  }
  await page.waitForFunction(() => !document.documentElement.classList.contains('ops-auth-locked') && Boolean(window.OPS_EXP2));
  await page.evaluate(() => window.OPS_EXP2.navigate('community'));
  await page.waitForSelector('.oc-start');
  return page;
}
const tab = (page, name) => page.click(`.oc-tabs [data-circle-tab="${name}"]`);
const close = async (page) => {
  expect(page.errors).toEqual([]);
  await page.context().unrouteAll({ behavior: 'ignoreErrors' });
  await page.context().close();
};

const WORDS = { tr: ['Sana özel', 'Örnek Üye'], en: ['For you', 'Sample Member'], de: ['Für dich', 'Beispielmitglied'] };
for (const [lang, width, theme] of [['tr', 390, 'light'], ['de', 390, 'dark'], ['en', 1440, 'dark'], ['de', 1000, 'light'], ['en', 320, 'light']]) {
  test(`Every Circle tab fits and speaks ${lang} at ${width}px (${theme})`, async ({ browser }) => {
    const page = await open(browser, { width, lang, theme });
    for (const w of WORDS[lang]) await expect(page.locator('#ops-circle')).toContainText(w);
    for (const name of ['feed', 'challenges', 'missions', 'compare', 'templates', 'profile']) {
      await tab(page, name);
      await expect(page.locator('.oc-tabs .active')).toHaveAttribute('data-circle-tab', name);
      if (name === 'compare') await page.waitForSelector('.oc-ratio');
      await page.waitForTimeout(400);
      const seen = await page.evaluate(() => {
        const root = document.getElementById('ops-circle');
        const small = [...root.querySelectorAll('button,select,summary,input:not([type=checkbox])')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && r.height < 32 && !e.matches('.oc-link'); }).map((e) => e.className || e.textContent);
        const nameless = [...root.querySelectorAll('button')].filter((e) => !(e.textContent.trim() || e.getAttribute('aria-label'))).length;
        return { text: root.innerText, wide: document.documentElement.scrollWidth - document.documentElement.clientWidth, small, nameless };
      });
      expect(seen.text, name).not.toMatch(/undefined|NaN|\[object|\bnull\b/);
      if (lang !== 'tr') expect(seen.text, name).not.toMatch(/Örnek|Üye|paylaş|görev|hafta|oran\b|sektör/i);
      expect(seen.wide, name).toBeLessThanOrEqual(1);
      expect(seen.small, name).toEqual([]);
      expect(seen.nameless, name).toBe(0);
    }
    await close(page);
  });
}

test('Reading and joining in: cards, like, save, comment, reply, solution badge, filters, member page', async ({ browser }) => {
  const page = await open(browser, { width: 390 });
  const story = page.locator('[data-circle-post="demo-post-1"]');
  await story.getByRole('button', { name: 'Sonraki kart' }).click();
  await expect(story.locator('.oc-slide')).toContainText('Sonra denedik');
  await story.getByRole('button', { name: 'Sonraki kart' }).press('ArrowRight');
  await expect(story.locator('.oc-slide')).toContainText('Şimdi izliyoruz');
  await expect(story.getByRole('button', { name: 'Sonraki kart' })).toBeDisabled();

  await story.locator('[data-circle-react="like"]').click();
  await expect(story.locator('[data-circle-react="like"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(story.locator('[data-circle-react="like"]')).toContainText('4');
  await story.locator('[data-circle-react="save"]').click();
  await story.locator('[data-oc="reply"]').first().click();
  await story.locator('.oc-say input').fill('Hayır, bizde aynı kaldı.');
  await story.locator('.oc-say button').click();
  await expect(story.locator('.oc-comment .oc-comment')).toContainText('Hayır, bizde aynı kaldı.');
  await story.locator('[data-oc="try"]').click();
  await expect(page.locator('.oc-note')).toContainText('Günlüğü');

  await page.click('[data-mode="saved"]');
  await expect(page.locator('#ops-circle [data-circle-post]')).toHaveCount(1);
  await page.click('[data-mode="feed"]');
  await page.click('.oc-circles [data-name="Ev & Yaşam"]');
  await expect(page.locator('.oc-sector h2')).toHaveText('Ev & Yaşam');
  await expect(page.locator('#ops-circle [data-circle-post]')).toHaveCount(1);
  await page.click('[data-oc="join-sector"]');
  await expect(page.locator('[data-oc="join-sector"]')).toHaveText('Ayrıl');
  await page.click('.oc-circles [data-name=""]');
  await page.selectOption('#oc-topic', 'İade');
  await expect(page.locator('#ops-circle [data-circle-post]')).toHaveCount(1);
  await expect(page.locator('.oc-comment.accepted')).toContainText('Çözüm');

  await page.locator('#ops-circle .oc-post .oc-link').first().click();
  await expect(page.locator('#ops-circle-sheet h2')).toContainText('Örnek Üye · Takı');
  await page.locator('#ops-circle-sheet .oc-member-row [data-oc="follow"]').click();
  await expect(page.locator('#ops-circle-sheet .oc-member-row')).toContainText('1 takipçi');
  await page.locator('#ops-circle-sheet [data-oc="sheet-close"]').first().click();
  await page.selectOption('#oc-topic', '');
  await page.click('[data-mode="following"]');
  await expect(page.locator('#ops-circle [data-circle-post]')).toHaveCount(1);
  await close(page);
});

test('Figures that arrive in the middle of a press do not swallow it, and are drawn after it', async ({ browser }) => {
  const page = await open(browser);
  const win = page.locator('.oc-start [data-kind="win"]');
  // This test sends its own redraw, so the first load has to be over: its late figures replaced the button while it was measured.
  await page.waitForFunction(() => Boolean(window.opsGetLiveProfitSnapshot?.()?.pnl));
  await page.waitForLoadState('networkidle');
  await win.scrollIntoViewIfNeeded();
  await page.evaluate(() => { document.querySelector('#exp2-root .oc').dataset.old = '1'; });
  const at = await win.boundingBox();
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.evaluate(() => document.dispatchEvent(new CustomEvent('ops-fx-change'))); // the shell draws the whole page again
  await page.mouse.up();
  await expect(page.locator('#exp2-c-title')).toBeVisible();
  await expect(page.locator('#exp2-root .oc[data-old]')).toHaveCount(0);
  await expect(page.locator('#exp2-c-title')).toBeVisible();
  // A press that ends elsewhere holds nothing back.
  await page.click('#ops-circle-sheet [data-oc="sheet-close"]');
  await page.evaluate(() => { document.querySelector('#exp2-root .oc').dataset.old = '1'; });
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.evaluate(() => document.dispatchEvent(new CustomEvent('ops-fx-change')));
  await page.mouse.move(5, 5);
  await page.mouse.up();
  await expect(page.locator('#exp2-root .oc[data-old]')).toHaveCount(0);
  await close(page);
});

test('Sharing a result: OPS supplies the figure, money stays out unless the member allows it', async ({ browser }) => {
  const page = await open(browser);
  await page.click('.oc-start [data-kind="win"]');
  await page.fill('#exp2-c-title', 'Marj için kargoyu yeniden konuştuk');
  await page.fill('#exp2-c-body', 'Bu ay 48.000 TL kazandık, kargo anlaşmasını yeniledik.');
  await page.click('#exp2-c-publish-btn');
  await expect(page.locator('#ops-circle-sheet .oc-note.bad')).toBeVisible();
  expect(await page.inputValue('#exp2-c-title')).toBe('Marj için kargoyu yeniden konuştuk');
  await page.fill('#exp2-c-body', 'Kargo anlaşmasını yeniledik ve küçük kutuya geçtik.');
  await page.locator('#ops-circle-sheet [data-oc="win"]').first().click();
  await expect(page.locator('#oc-preview .oc-win')).toBeVisible();
  await page.click('[data-oc="slide-add"]');
  await page.fill('#oc-s-t-0', 'Önce');
  await page.fill('#oc-s-x-0', 'Büyük kutu kullanıyorduk.');
  await expect(page.locator('#oc-preview .oc-slide')).toContainText('Büyük kutu');
  await page.click('#exp2-c-publish-btn');
  const mine = page.locator('#ops-circle [data-circle-post]').filter({ hasText: 'yeniden konuştuk' });
  await expect(mine.locator('.oc-win')).toContainText('Örnek veriden hesaplandı');
  await expect(mine).not.toContainText('₺');
  await close(page);
});

test('A challenge goes from plan to shared lesson, a mission pays once, a review pays the reviewer', async ({ browser }) => {
  const page = await open(browser, { width: 390 });
  await tab(page, 'challenges');
  await page.click('[data-circle-join-ch="chl-margin-lift"]');
  const card = page.locator('[data-challenge="chl-margin-lift"]');
  await expect(card).toContainText('0 / 3 adım');
  await card.locator('textarea').fill('İkinci ürüne indirim yerine küçük bir hediye koyacağım.');
  await card.locator('[type="submit"]').click();
  await expect(card).toContainText('1 / 3 adım');
  await expect(card.locator('.oc-own')).toContainText('Yalnızca sen görürsün');
  await card.locator('textarea').fill('Sepet büyüdü, marj değişmedi. Tekrar ederim.');
  await card.locator('[type="submit"]').click();
  await card.locator('[data-oc="compose"]').click();
  await page.fill('#exp2-c-title', 'İndirim yerine hediye');
  await page.fill('#exp2-c-body', 'Küçük hediye, indirimden daha az marj götürdü.');
  await page.click('#exp2-c-publish-btn');
  await expect(card).toContainText('Tamamladın');

  await tab(page, 'missions');
  await expect(page.locator('.oc-purse b')).toHaveText('0');
  const task = page.locator('[data-mission="mt_integration_vote"]');
  await task.locator('.oc-mission-head').click();
  await expect(task.locator('[type="submit"]')).toBeDisabled();
  await task.locator('textarea').fill('Trendyol isterim, çünkü siparişlerimizin yarısı oradan geliyor.');
  await task.locator('[type="submit"]').click();
  await expect(page.locator('.oc-purse b')).toHaveText('5');
  await expect(task.locator('textarea')).toHaveCount(0);
  await page.locator('[data-oc="review"][data-decision="helpful"]').click();
  await expect(page.locator('.oc-purse b')).toHaveText('7');

  await expect(page.locator('.oc-ledger li')).toHaveCount(2);
  await tab(page, 'profile');
  await expect(page.locator('.oc-teaser')).toContainText('7 ek analiz hakkın var');
  await expect(page.locator('.oc-achievements .earned')).not.toHaveCount(0);
  await page.click('[data-oc="edit"]');
  await page.fill('#oc-p-name', 'Deneme Atölyesi');
  await page.locator('.oc-edit [type="submit"]').click();
  await expect(page.locator('.oc-me h2')).toHaveText('Deneme Atölyesi');
  const allow = page.locator('label[for="oc-t-fin"]');
  await allow.click();
  await expect(page.locator('#oc-t-fin')).toBeChecked();
  await page.reload();
  await page.waitForFunction(() => Boolean(window.OPS_EXP2) && !document.documentElement.classList.contains('ops-auth-locked'));
  await page.evaluate(() => window.OPS_EXP2.navigate('community', { circleTab: 'profile' }));
  await expect(page.locator('#oc-t-fin')).toBeChecked();
  await expect(page.locator('.oc-me h2')).toHaveText('Deneme Atölyesi');

  await page.click('.oc-leave summary');
  await page.click('[data-oc="leave"]');
  await page.click('[data-oc="leave"]');
  await expect(page.locator('.oc-note')).toContainText('silindi');
  await tab(page, 'profile');
  await expect(page.locator('.oc-me h2')).not.toHaveText('Deneme Atölyesi');
  await page.click('.oc-teaser [data-circle-tab="missions"]');
  await expect(page.locator('.oc-purse b')).toHaveText('7');
  await close(page);
});

test('Two members of the live community: question, answer, solution, notification, report and block', async ({ browser }) => {
  const [asker, helper] = await Promise.all([open(browser, { email: 'qa-reviewer@ops-verify.local' }), open(browser, { email: 'qa-durability@ops-verify.local', width: 390 })]);
  const title = `İade formu nasıl olmalı ${Date.now() % 100000}`;
  await expect(asker.locator('#ops-circle')).not.toContainText('Örnek Üye'); // sample members never reach a real account
  await asker.click('.oc-start [data-kind="question"]');
  await asker.fill('#exp2-c-title', title);
  await asker.fill('#exp2-c-body', 'Hangi soruları soruyorsunuz, müşteriler dolduruyor mu?');
  await asker.click('#exp2-c-publish-btn');
  await expect(asker.locator('#ops-circle')).toContainText(title);

  await tab(helper, 'missions');
  await tab(helper, 'feed');
  const seen = helper.locator('#ops-circle [data-circle-post]').filter({ hasText: title });
  await expect(seen).toHaveCount(1);
  expect(await helper.locator('#ops-circle').innerText()).not.toMatch(/ops-verify|QA Reviewer|qa-reviewer/i);
  await seen.locator('.oc-say input').fill('Üç seçenek ve bir boş alan yeterli oluyor.');
  await seen.locator('.oc-say button').click();
  await expect(seen.locator('.oc-comment')).toHaveCount(1);

  await tab(asker, 'missions');
  await tab(asker, 'feed');
  await expect(asker.locator('.oc-bell i')).toBeVisible();
  await asker.click('.oc-bell');
  await asker.locator('#ops-circle-sheet [data-oc="open-post"]').first().click();
  await asker.locator('#ops-circle-sheet [data-oc="accept"]').click();
  await expect(asker.locator('#ops-circle-sheet .oc-comment.accepted')).toHaveCount(1);
  await asker.locator('#ops-circle-sheet [data-oc="sheet-close"]').click();

  await tab(helper, 'missions');
  await expect(helper.locator('.oc-ledger li').first()).toBeVisible();
  await tab(helper, 'feed');
  await seen.locator('.oc-menu summary').click();
  await seen.locator('[data-circle-report]').click();
  await expect(helper.locator('.oc-note')).toContainText('iletildi');
  await seen.locator('.oc-menu summary').click();
  await seen.locator('[data-circle-block]').click();
  await expect(seen).toHaveCount(0);
  await tab(helper, 'profile');
  await helper.locator('[data-circle-unblock]').click();
  await expect(helper.locator('[data-circle-unblock]')).toHaveCount(0);
  await close(asker);
  await close(helper);
});

test('Sector comparison: looking shares nothing, joining needs consent, leaving deletes, talk and action links work', async ({ browser }) => {
  const page = await open(browser, { width: 390 });
  const sent = [], asked = [];
  page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('benchmark')) sent.push(r.url()); if (r.method() === 'GET' && r.url().includes('/circle/compare')) asked.push(r.url()); });
  await tab(page, 'compare');
  await expect(page.locator('.oc-ratio')).toHaveCount(4);
  // The shop's own figures come from the first load, not from working out the profit statement again.
  expect(asked.length).toBe(1);
  expect(asked.every((u) => u.includes('own=0'))).toBe(true);
  expect(await page.evaluate(() => Object.values(window.OPS_EXP2.state.bundle.own_ratios.values).filter((v) => v !== null).length)).toBe(await page.locator('.oc-ratios i.me').count());
  await expect(page.locator('.oc-ratio.open')).toHaveCount(1); // the weakest one, with one main button
  await expect(page.locator('#oc-body .exp2-btn-dark, #oc-body .exp2-btn-primary')).toHaveCount(1);
  await page.click('[data-key="refund_rate"]');
  await expect(page.locator('[data-ratio="refund_rate"]')).toHaveClass(/open/);
  // Right is always the good side, also for a ratio that is better when low.
  const x = (sel) => page.locator(sel).evaluate((e) => e.getBoundingClientRect().left);
  expect(await x('[data-ratio="refund_rate"] .tick.best')).toBeGreaterThan(await x('[data-ratio="refund_rate"] .tick:not(.best)'));
  await page.selectOption('#oc-industry', 'fashion');
  await expect(page.locator('[data-ratio="profit_margin"] .tick').first()).toContainText('%24');
  expect(sent).toEqual([]);
  await expect(page.locator('.oc-pact')).toContainText('yalnızca sen');

  await page.click('.oc-pact [data-oc="join-open"]');
  await expect(page.locator('#oc-j-profit_margin')).not.toHaveValue('');
  await page.click('.oc-join [type="submit"]');
  expect(sent).toEqual([]); // no consent, no request
  await page.check('#oc-j-ok');
  await page.fill('#oc-j-ad_spend_ratio', '70');
  await page.click('.oc-join [type="submit"]');
  await expect(page.locator('.oc-note.bad')).toContainText('%98');
  await expect(page.locator('#oc-j-ad_spend_ratio')).toHaveValue('70');
  await page.fill('#oc-j-ad_spend_ratio', '12');
  await page.click('.oc-join [type="submit"]');
  await expect(page.locator('.oc-pact.joined')).toContainText('senden başka 5 üyeye ulaşınca');
  await expect(page.locator('.oc-note')).toContainText('+5');
  await page.click('.oc-pact [data-oc="withdraw"]');
  await page.click('.oc-pact [data-oc="withdraw"]');
  await expect(page.locator('.oc-note')).toContainText('silindi');
  await expect(page.locator('.oc-pact.joined')).toHaveCount(0);

  await page.locator('.oc-ratio.open [data-oc="ratio-talk"]').click();
  await expect(page.locator('#oc-topic')).toHaveValue('İade');
  await expect(page.locator('#ops-circle [data-circle-post]')).toHaveCount(1);
  await tab(page, 'compare');
  await page.locator('.oc-ratio.open [data-oc="ratio-go"]').click();
  await expect(page.locator('#ops-circle')).toHaveCount(0);
  await close(page);
});

test('On a phone the first post is on the first screen, the comment box waits, two taps like once', async ({ browser }) => {
  const page = await open(browser, { width: 390 });
  await page.waitForSelector('[data-circle-post]');
  const top = await page.locator('[data-circle-post] h3').first().evaluate((e) => e.getBoundingClientRect().bottom);
  expect(top).toBeLessThan(790); // above the phone's own bottom bar
  const card = page.locator('[data-circle-post="demo-post-1"]');
  await expect(card.locator('.oc-say')).toBeHidden();
  const like = card.locator('[data-circle-react="like"]');
  const twice = async () => {
    await page.waitForLoadState('networkidle'); // a late answer redraws the feed
    // One step: the answer to the previous like may redraw the card between two separate ones.
    const box = await card.locator('h3').evaluate((e) => { e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); return { x: r.x, y: r.y }; });
    for (let i = 0; i < 2; i++) await page.touchscreen.tap(box.x + 20, box.y + 8);
  };
  await twice();
  await expect(like).toHaveAttribute('aria-pressed', 'true');
  await twice();
  await page.waitForTimeout(800);
  await expect(like).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.oc-burst')).toHaveCount(0);
  await card.locator('[data-oc="comment-focus"]').click();
  await expect(card.locator('.oc-say input')).toBeFocused();
  await close(page);
});

test('When the community cannot be reached, Circle says so and recovers', async ({ browser }) => {
  const page = await open(browser);
  await page.context().route(`${LIVE_API}/v2/circle?**`, (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"detail":"x"}' }));
  await page.click('[data-mode="explore"]');
  await expect(page.locator('.oc-note.bad')).toBeVisible();
  await expect(page.locator('#ops-circle [data-circle-post]')).not.toHaveCount(0);
  await page.context().unroute(`${LIVE_API}/v2/circle?**`);
  await page.click('[data-mode="feed"]');
  await expect(page.locator('.oc-note.bad')).toHaveCount(0);
  await close(page);
});

test('Templates, rules and alerts from before are all still there', async ({ browser }) => {
  const page = await open(browser);
  await page.evaluate(() => window.go('cobuild'));
  await expect(page.locator('.oc-tabs .active')).toHaveAttribute('data-circle-tab', 'templates');
  await expect(page.locator('#ops-tpl-title')).toBeVisible();
  for (const k of ['memory', 'automations', 'qa']) {
    await page.click(`#exp2-legacy-slot [data-subtab="${k}"]`);
    await expect(page.locator(`#exp2-legacy-slot [data-subtab="${k}"]`)).toHaveClass(/active/);
    await expect(page.locator('#exp2-legacy-slot .ops-cb-card:visible h3').first()).toBeVisible();
  }
  await close(page);
});
