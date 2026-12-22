import 'server-only';
import nodemailer from 'nodemailer';
import { BRAND } from '@/lib/brand';

/**
 * E-posta gönderimi (Gmail).
 * Vercel ortam değişkenleri:
 *   GMAIL_USER          → gönderen Gmail adresi
 *   GMAIL_APP_PASSWORD  → Google Hesabı > Güvenlik > Uygulama şifreleri'nden alınan 16 haneli şifre
 * (İsteğe bağlı: SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS ile başka bir sunucu da kullanılabilir.)
 * SMTP'nin kapalı olduğu sunucularda (ör. Render ücretsiz): BREVO_API_KEY + MAIL_FROM (Brevo'da doğrulanmış
 * gönderen adresi) verilirse e-posta Brevo'nun HTTPS API'si ile gider (ücretsiz planda günde 300 e-posta).
 */
export function mailConfigured(): boolean {
  return !!process.env.BREVO_API_KEY || !!((process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) || (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS));
}

function transport() {
  if (process.env.SMTP_HOST) {
    const port = Number(process.env.SMTP_PORT || 465);
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST, port, secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.GMAIL_USER, pass: (process.env.GMAIL_APP_PASSWORD ?? '').replace(/\s+/g, '') },
  });
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export async function sendMail(to: string, subject: string, text: string, html?: string) {
  if (!mailConfigured()) throw new Error('E-posta gönderimi ayarlanmamış (GMAIL_USER ve GMAIL_APP_PASSWORD).');
  if (process.env.BREVO_API_KEY) return sendViaBrevo(to, subject, text, html);
  const from = process.env.MAIL_FROM || `${BRAND.name} <${process.env.GMAIL_USER || process.env.SMTP_USER}>`;
  await transport().sendMail({ from, to, subject, text, html });
}

/** Brevo HTTPS API (SMTP portu kapalı sunucular için) */
async function sendViaBrevo(to: string, subject: string, text: string, html?: string) {
  const fromRaw = process.env.MAIL_FROM || process.env.GMAIL_USER || '';
  const m = fromRaw.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  const sender = m ? { name: m[1] || BRAND.name, email: m[2] } : { name: BRAND.name, email: fromRaw.trim() };
  if (!sender.email) throw new Error('Brevo için gönderen adresi (MAIL_FROM) girilmemiş.');
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY!, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender, to: [{ email: to }], subject, textContent: text, ...(html && { htmlContent: html }) }),
  });
  if (!res.ok) throw new Error(`E-posta gönderilemedi (Brevo ${res.status}): ${(await res.text()).slice(0, 200)}`);
}

export async function sendResetMail(to: string, name: string, link: string) {
  const text = `Merhaba ${name || ''},

${BRAND.name} panelinde şifrenizi sıfırlamak için bir istek aldık.
Yeni şifre oluşturmak için bu bağlantıya tıklayın (1 saat geçerlidir, tek kullanımlıktır):

${link}

Bu isteği siz yapmadıysanız bu e-postayı yok sayın; şifreniz değişmez.`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#0f172a">
<h2 style="color:#4f46e5">Şifre sıfırlama</h2>
<p>Merhaba ${esc(name || '')},</p>
<p>${BRAND.name} panelinde şifrenizi sıfırlamak için bir istek aldık. Yeni şifre oluşturmak için butona tıklayın:</p>
<p style="text-align:center;margin:28px 0"><a href="${esc(link)}" style="background:#4f46e5;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">Yeni şifre oluştur</a></p>
<p style="font-size:13px;color:#475569">Bağlantı 1 saat geçerlidir ve yalnızca bir kez kullanılabilir.<br>Bu isteği siz yapmadıysanız bu e-postayı yok sayın; şifreniz değişmez.</p>
</div>`;
  await sendMail(to, `${BRAND.name} — şifre sıfırlama`, text, html);
}

export async function sendPasswordChangedMail(to: string, name: string) {
  await sendMail(to, `${BRAND.name} — şifreniz değiştirildi`,
    `Merhaba ${name || ''},\n\n${BRAND.name} panelindeki şifreniz az önce değiştirildi ve diğer cihazlardaki oturumlar kapatıldı.\nBu değişikliği siz yapmadıysanız hemen "Şifremi unuttum" ile yeni şifre oluşturun.`);
}
