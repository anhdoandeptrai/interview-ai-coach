import { spawn, spawnSync } from 'node:child_process';
import { randomBytes, randomUUID, webcrypto, createHmac } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const apiRoot = path.join(root, 'apps/mobile-edge-api');
const outputDir = path.join(root, process.env.DEMO_FAST ? 'outputs/web-demo-preview' : 'outputs/web-demo-20261024');
const state = `.cache/interview-demo-${randomUUID()}`;
const persistTo = `../../node_modules/${state}`;
const api = 'http://127.0.0.1:8787/api/v1';
const adminToken = randomBytes(32).toString('base64url');
const password = 'Demo-Only-Password-2026';
const stamp = randomUUID().slice(0, 8);
const adminEmail = `admin.demo.${stamp}@example.test`;
const recruiterEmail = `recruiter.demo.${stamp}@example.test`;
const learnerEmail = `candidate.demo.${stamp}@example.test`;
const companyName = 'Công ty Công nghệ Demo';
const jobTitle = 'Kỹ sư Flutter cấp cao';
const learnerName = 'Nguyễn Minh Anh';
const children = [];
const captions = [];
let context;
let browser;
let page;

function run(command, args, cwd = root, env = process.env) {
  const result = spawnSync(command, args, { cwd, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed with exit ${result.status}`);
}
function start(command, args, cwd, env) {
  const child = spawn(command, args, { cwd, env: { ...process.env, ...env }, stdio: 'ignore', detached: true });
  children.push(child);
  child.on('exit', (code) => { if (code && code !== 0) console.error(`${command} exited with ${code}`); });
  return child;
}
async function waitFor(url) {
  const until = Date.now() + 120_000;
  while (Date.now() < until) {
    try { const response = await fetch(url); if (response.ok) return; } catch { /* server is starting */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Local service did not become ready: ${url}`);
}
function base64url(value) { return Buffer.from(value).toString('base64url'); }
async function credentials(value) {
  const saltBytes = randomBytes(16);
  const key = await webcrypto.subtle.importKey('raw', Buffer.from(value, 'utf8'), 'PBKDF2', false, ['deriveBits']);
  const verifier = await webcrypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: 600_000 }, key, 256);
  return { salt: base64url(saltBytes), verifier: base64url(Buffer.from(verifier)) };
}
async function jsonRequest(url, options = {}) {
  const response = await fetch(`${api}${url}`, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${options.method ?? 'GET'} ${url}: ${response.status} ${body.message ?? ''}`);
  return body;
}
async function login(email, verifier) {
  const challenge = await jsonRequest('/auth/challenge', { method: 'POST', body: JSON.stringify({ email }) });
  const proof = createHmac('sha256', Buffer.from(verifier, 'base64url'))
    .update(`${challenge.challengeId}.${challenge.nonce}.${email}`).digest('base64url');
  return jsonRequest('/auth/login', { method: 'POST', body: JSON.stringify({ email, challengeId: challenge.challengeId, proof }) });
}
async function caption(text, seconds = 13) {
  if (process.env.DEMO_FAST) seconds = 1;
  captions.push({ start: caption.time, end: caption.time + seconds, text });
  caption.time += seconds;
  await page.evaluate((value) => { const node = document.querySelector('[data-demo-caption]'); if (node) node.textContent = value; }, text);
  await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
}
caption.time = 0;
function assert(condition, message) { if (!condition) throw new Error(message); }

try {
  await mkdir(outputDir, { recursive: true });
  run('pnpm', ['exec', 'wrangler', 'd1', 'migrations', 'apply', 'interview-mobile-demo', '--local', '--persist-to', persistTo], apiRoot);
  start('pnpm', ['exec', 'wrangler', 'dev', '--local', '--ip', '127.0.0.1', '--port', '8787', '--var', `ADMIN_BOOTSTRAP_TOKEN:${adminToken}`, '--persist-to', persistTo], apiRoot);
  start('pnpm', ['--filter', '@interview/admin-web', 'dev', '--', '--host', '127.0.0.1', '--port', '5173'], root, { VITE_ADMIN_API_URL: `${api}/` .replace(/\/$/u, '') });
  start('pnpm', ['--filter', '@interview/recruiter-web', 'dev', '--', '--host', '127.0.0.1', '--port', '5174'], root, { VITE_RECRUITER_API_URL: api });
  await Promise.all([waitFor('http://127.0.0.1:8787/health'), waitFor('http://127.0.0.1:5173/'), waitFor('http://127.0.0.1:5174/')]);

  const adminCredentials = await credentials(password);
  await jsonRequest('/auth/bootstrap-admin', { method: 'POST', headers: { 'X-Admin-Bootstrap-Token': adminToken }, body: JSON.stringify({ email: adminEmail, displayName: 'Quản trị viên Demo', ...adminCredentials }) });

  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: outputDir, size: { width: 1920, height: 1080 } }, deviceScaleFactor: 1 });
  page = await context.newPage();
  await page.goto('http://127.0.0.1:5173/');
  await page.evaluate(() => {
    document.body.innerHTML = `<div style="height:100vh;background:#eef3fa;font-family:Inter,system-ui,sans-serif;display:flex;flex-direction:column">
      <header style="height:48px;background:#101e38;color:white;display:flex;align-items:center;justify-content:space-between;padding:0 22px;font-size:14px;font-weight:700;letter-spacing:.2px">
        <span>INTERVIEW COACH · DEMO TÍCH HỢP ADMIN + RECRUITER</span><span style="color:#91f2c2">LOCAL · REALTIME</span>
      </header>
      <main style="flex:1;display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:8px;min-height:0">
        <section style="display:flex;flex-direction:column;min-width:0;background:white;border-radius:12px;overflow:hidden"><div style="height:32px;padding:7px 14px;background:#f5f8ff;color:#253c64;font-size:12px;font-weight:700;box-sizing:border-box">CỔNG ADMIN · 5173</div><iframe name="admin" src="http://127.0.0.1:5173/" style="border:0;flex:1;width:100%"></iframe></section>
        <section style="display:flex;flex-direction:column;min-width:0;background:white;border-radius:12px;overflow:hidden"><div style="height:32px;padding:7px 14px;background:#f5f8ff;color:#253c64;font-size:12px;font-weight:700;box-sizing:border-box">CỔNG RECRUITER · 5174</div><iframe name="recruiter" src="http://127.0.0.1:5174/" style="border:0;flex:1;width:100%"></iframe></section>
      </main>
      <footer data-demo-caption style="height:86px;box-sizing:border-box;background:#101e38;color:white;display:flex;align-items:center;padding:14px 28px;font-size:21px;line-height:1.35"></footer>
    </div>`;
  });
  const admin = page.frameLocator('iframe[name="admin"]');
  const recruiter = page.frameLocator('iframe[name="recruiter"]');
  await recruiter.getByRole('button', { name: /Tạo tài khoản nhà tuyển dụng/ }).click();
  await recruiter.getByLabel('Tên hiển thị').fill('Trần Gia Huy');
  await recruiter.getByLabel('Email').fill(recruiterEmail);
  await recruiter.getByLabel('Mật khẩu').fill(password);
  await recruiter.locator('form button[type="submit"]').click();
  await recruiter.getByText(/đang chờ quản trị viên kích hoạt/i).waitFor();
  await caption('Nhà tuyển dụng đăng ký tài khoản. Tài khoản mới ở trạng thái chờ duyệt và chưa vào được không gian làm việc.', 22);

  await admin.getByLabel('Email').fill(adminEmail);
  await admin.getByLabel('Mật khẩu').fill(password);
  await admin.locator('form button[type="submit"]').click();
  await admin.getByRole('heading', { name: 'Tổng quan hệ thống' }).waitFor();
  await admin.getByRole('button', { name: 'Tài khoản nhà tuyển dụng' }).click();
  await admin.getByText(recruiterEmail).waitFor();
  await caption('Admin nhận thấy hồ sơ đang chờ. Chỉ quản trị viên trường có quyền kích hoạt Recruiter.', 22);
  await admin.getByRole('button', { name: 'Kích hoạt' }).click();
  await admin.getByText(/đã có thể đăng nhập/i).waitFor();
  await caption('Admin kích hoạt tài khoản. Thay đổi được ghi audit và gửi sự kiện realtime tới tài khoản Recruiter.', 22);
  await recruiter.getByLabel('Email').fill(recruiterEmail);
  await recruiter.getByLabel('Mật khẩu').fill(password);
  await recruiter.locator('form button[type="submit"]').click();
  await recruiter.getByRole('button', { name: 'Cài đặt' }).waitFor();
  await caption('Recruiter đăng nhập sau khi được duyệt và bắt đầu thiết lập hồ sơ tổ chức.', 22);

  await recruiter.getByRole('button', { name: 'Cài đặt' }).click();
  await recruiter.getByRole('tab').nth(1).click();
  await recruiter.getByRole('textbox').nth(0).fill(companyName);
  await recruiter.getByRole('textbox').nth(1).fill('Đơn vị tuyển dụng kỹ sư phần mềm và phát triển sản phẩm số.');
  await recruiter.getByRole('button', { name: 'Tạo hồ sơ doanh nghiệp' }).click();
  await recruiter.getByText(/Đã tạo hồ sơ doanh nghiệp/i).waitFor();
  await caption('Recruiter tạo tổ chức. Trạng thái tổ chức chờ xác minh, nên chưa thể đăng tin tuyển dụng.', 22);

  await admin.getByRole('button', { name: 'Tổ chức' }).click();
  await admin.getByText(companyName).waitFor();
  const orgRow = admin.getByRole('row').filter({ hasText: companyName });
  await orgRow.getByRole('button', { name: 'Xác minh' }).click();
  await admin.getByRole('button', { name: 'Xác nhận' }).click();
  await admin.getByText(companyName).waitFor();
  await recruiter.getByText(/Đã xác minh/i).waitFor({ timeout: 15_000 });
  await caption('Admin xác minh tổ chức. Recruiter nhận cập nhật trạng thái qua WebSocket rồi tải dữ liệu mới từ API.', 22);
  const recruiterFrame = page.frame({ name: 'recruiter' });
  const activeRecruiterSession = await recruiterFrame.evaluate(() => JSON.parse(sessionStorage.getItem('interview.recruiter.session') ?? 'null'));
  const organizations = await jsonRequest('/recruiter/organizations', { headers: { Authorization: `Bearer ${activeRecruiterSession.accessToken}` } });
  assert(organizations[0]?.status === 'VERIFIED', 'Recruiter did not receive the verified organization state');
  await recruiter.getByRole('button', { name: 'Tin tuyển dụng' }).click();
  await recruiter.getByRole('button', { name: 'Tạo tin mới' }).click();
  await recruiter.getByLabel('Tên vị trí tuyển dụng').fill(jobTitle);
  await recruiter.getByLabel('Mô tả công việc').fill('Phát triển ứng dụng di động với Flutter, phối hợp cùng nhóm sản phẩm và đảm bảo chất lượng phát hành.');
  await recruiter.getByLabel('Địa điểm').fill('Thành phố Hồ Chí Minh');
  await recruiter.getByLabel('Kỹ năng bắt buộc').fill('Flutter, Dart');
  await recruiter.getByRole('button', { name: 'Tạo bản nháp' }).click();
  await recruiter.getByText(jobTitle).waitFor();
  await caption('Sau khi tổ chức được xác minh, Recruiter tạo bản nháp vị trí Flutter và bổ sung kỹ năng cần thiết.', 22);

  await admin.getByRole('button', { name: 'Kiểm duyệt' }).click();
  await recruiter.getByRole('row').filter({ hasText: jobTitle }).click();
  await recruiter.getByRole('button', { name: 'Đăng tin' }).click();
  await caption('Recruiter đăng tin. Cổng Admin đang mở sẵn trang kiểm duyệt và tự tải lại tin mới qua sự kiện realtime.', 22);
  await admin.getByText(jobTitle).waitFor({ timeout: 20_000 });
  await caption('Hai cổng hiển thị cùng lúc: tin vừa đăng xuất hiện bên Admin mà không cần tải lại trang thủ công.', 22);

  const learnerCredentials = await credentials(password);
  await jsonRequest('/auth/register', { method: 'POST', body: JSON.stringify({ email: learnerEmail, displayName: learnerName, role: 'LEARNER', ...learnerCredentials }) });
  const learner = await login(learnerEmail, learnerCredentials.verifier);
  const adminSession = await login(adminEmail, adminCredentials.verifier);
  assert(learner.accessToken, 'Learner session missing');
  assert(adminSession.accessToken, 'Admin session missing');
  let opportunityId;
  const jobRows = await jsonRequest('/admin/opportunities?search=' + encodeURIComponent(jobTitle), { headers: { Authorization: `Bearer ${adminSession.accessToken}` } });
  opportunityId = (Array.isArray(jobRows) ? jobRows : jobRows.items ?? []).find((item) => item.title === jobTitle)?.id;
  assert(opportunityId, 'Could not locate the published demo opportunity');
  await jsonRequest(`/opportunities/${opportunityId}/apply`, { method: 'POST', headers: { Authorization: `Bearer ${learner.accessToken}` }, body: '{}' });

  await recruiter.getByRole('button', { name: 'Tìm ứng viên' }).click();
  await recruiter.getByText(learnerName).waitFor({ timeout: 15_000 });
  await recruiter.getByRole('row').filter({ hasText: learnerName }).click();
  await caption('Recruiter mở hồ sơ ứng tuyển mẫu. Ứng viên chưa công khai CV nên hệ thống chưa hiển thị điểm phù hợp.', 22);
  await recruiter.getByRole('button', { name: 'Ưu tiên' }).click();
  await recruiter.getByText('Ưu tiên', { exact: true }).waitFor();
  await caption('Recruiter đưa ứng viên vào danh sách ưu tiên. Toàn bộ hành trình đăng ký, xác minh, đăng tin và xử lý hồ sơ đã hoàn tất.', 22);

  const videoPath = await page.video().path();
  await context.close();
  context = null;
  const webm = path.join(outputDir, 'interview-ai-coach-admin-recruiter-demo.webm');
  await rename(videoPath, webm);
  run('ffmpeg', ['-y', '-i', webm, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-r', '30', '-movflags', '+faststart', path.join(outputDir, 'interview-ai-coach-admin-recruiter-demo.mp4')]);
  await rm(webm, { force: true });
  const srt = captions.map((item, index) => `${index + 1}\n${timecode(item.start)} --> ${timecode(item.end)}\n${item.text}\n`).join('\n');
  await writeFile(path.join(outputDir, 'interview-ai-coach-admin-recruiter-demo.vi.srt'), srt);
  console.log(`Saved video to ${path.join(outputDir, 'interview-ai-coach-admin-recruiter-demo.mp4')}`);
} finally {
  if (context) await context.close().catch(() => undefined);
  if (browser) await browser.close().catch(() => undefined);
  for (const child of children) {
    try { process.kill(-child.pid, 'SIGTERM'); } catch { child.kill('SIGTERM'); }
  }
}

function timecode(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = seconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')},000`;
}
