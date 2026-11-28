import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
assert(!/https?:\/\/cdn\.|unpkg\.com|jsdelivr\.net/i.test(html), 'Zero external CDN rule');

const m = html.match(/<script>([\s\S]*?)<\/script>/);
assert(m, 'Script tag must exist');
const ctx = { globalThis: {} };
vm.runInNewContext(m[1], ctx);
const core = ctx.globalThis.__FEISHU_OPS_CORE__;
assert(core, 'OpsCore exported in headless mode');

// Test 1: Quoted CSV with embedded newline & comma
const csvSample = '姓名,邮箱,手机号,日期\n"张,三\n研发",ZHANG@FOO.COM,+86 138-0013-8000,2026/11/5\n张三,zhang@foo.com,13800138000,2026/11/6';
const parsed = core.parseDelimited(csvSample);
assert.equal(parsed.rows.length, 2);
assert.equal(parsed.rows[0]['姓名'], '张,三\n研发');

// Test 2: Clean & dedup richest
const res = core.cleanAndDedup(parsed.headers, parsed.rows);
assert.equal(res.total, 2);
assert.equal(res.cleanRows.length, 1);
assert.equal(res.duplicates.length, 1);
assert.equal(res.cleanRows[0]['邮箱'], 'zhang@foo.com');
assert.equal(res.cleanRows[0]['手机号'], '13800138000');
assert.equal(res.cleanRows[0]['日期'], '2026-11-05');

// Test 3: Inquiry EML extraction & dedup
const emls = [
  'From: Alice <Alice@Buy.com>\nSubject: Urgent Quote 200 pcs\nDate: 2026-11-27\nUSA $3,000',
  'From: alice@buy.com\nSubject: Re: Quote\nDate: 2026-11-28\nFollow up',
].join('\n===\n');
const inq = core.parseInquiries(emls);
assert.equal(inq.length, 1);
assert.equal(inq[0]['来信次数'], '2');
assert.equal(inq[0]['意向分级'], '高意向');
assert.equal(inq[0]['数量'], '200 pcs');

// Test 4: BOM CSV export
const exported = core.toCsv(['A', 'B'], [{ A: 'x,y', B: 'z' }]);
assert(exported.startsWith('\uFEFF"x,y"') === false && exported.includes('"x,y"'));

console.log('ALL_TESTS_PASSED: 4/4');
