/* The sample shop shown on the home page. Every number on that page comes from here, so the hero, the 3D scene,
 * the story and the product tabs can never disagree with each other. It is invented data and always labelled so.
 * All amounts are TRY per month; the page converts them for display.
 */
(function () {
  'use strict';
  var BASE = {
    organic: 217400,                                     // sales that did not come from ads
    productRate: 0.36, serviceRate: 0.14,                // product cost; shipping, fees and returns
    fixed: 18460, orders: 620, bestMonth: 520000,
    goal: 150000, taxDue: 42000, taxSaved: 30240,
    channels: [
      { id: 'meta', name: 'Meta', spend: 42000, roas: 3.6 },
      { id: 'google', name: 'Google', spend: 24000, roas: 3.1 },
      { id: 'tiktok', name: 'TikTok', spend: 30000, roas: 1.4 },
    ],
    customers: { one: 300, few: 88, many: 24 },          // 1 order, 2-3 orders, 4 or more
  };

  /* tiktokSpend changes the decision in the story. adCost makes the same sales cost that much more to advertise. */
  function compute(opts) {
    var o = opts || {}, cost = 1 + (Number(o.adCost) || 0);
    var channels = BASE.channels.map(function (c) {
      var base = c.id === 'tiktok' && o.tiktokSpend != null ? Math.max(0, Number(o.tiktokSpend)) : c.spend;
      return { id: c.id, name: c.name, spend: base * cost, sales: base * c.roas, roas: c.roas / cost };
    });
    var adSpend = 0, adSales = 0;
    channels.forEach(function (c) { adSpend += c.spend; adSales += c.sales; });
    var sales = BASE.organic + adSales;
    var product = sales * BASE.productRate, service = sales * BASE.serviceRate;
    var profit = sales - product - service - adSpend - BASE.fixed;
    var contribution = 1 - BASE.productRate - BASE.serviceRate;
    return {
      channels: channels, sales: sales, product: product, service: service, adSpend: adSpend, adSales: adSales, fixed: BASE.fixed,
      profit: profit, margin: profit / sales * 100, roas: adSpend ? adSales / adSpend : null, breakEven: 1 / contribution, contribution: contribution,
      goal: BASE.goal, goalPct: Math.min(100, profit / BASE.goal * 100), salesPct: Math.min(100, sales / BASE.bestMonth * 100),
      taxDue: BASE.taxDue, taxSaved: BASE.taxSaved, taxPct: BASE.taxSaved / BASE.taxDue * 100,
      orders: BASE.orders, customers: BASE.customers, customerTotal: BASE.customers.one + BASE.customers.few + BASE.customers.many,
    };
  }
  /* Lit share of each floor, on the same scales as the building inside the app (visual-3d.js). */
  function lights(m) {
    return [m.salesPct, m.roas === null ? 0 : Math.min(100, m.roas * 25), m.taxPct, Math.max(0, Math.min(100, m.margin * 2.5)), m.goalPct];
  }
  window.OPS_HOME_MODEL = { base: BASE, compute: compute, lights: lights };
})();
