import 'server-only';
import nodemailer from 'nodemailer';
import { RESTAURANT } from '@/lib/restaurant';

/**
 * Báo đặt bàn mới về hộp thư của nhà hàng.
 *
 * Cần SMTP_USER + SMTP_PASS (mật khẩu ứng dụng Gmail) trong môi trường.
 * Thiếu thì chỉ ghi log và bỏ qua — không bao giờ làm hỏng việc đặt bàn của khách.
 */
type Booking = {
  reference: string;
  status: string;
  date: string;
  minute: number;
  partySize: number;
  name: string;
  email: string;
  phone: string;
  occasion?: string | null;
  note?: string | null;
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export async function notifyNewReservation(b: Booking): Promise<void> {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) {
    console.warn('[notify] SMTP_USER/SMTP_PASS chưa đặt — không gửi mail đặt bàn', b.reference);
    return;
  }
  const to = process.env.RESERVATION_NOTIFY_TO || 'xigon1987@gmail.com';
  try {
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT || 465),
      secure: (process.env.SMTP_PORT || '465') === '465',
      auth: { user, pass },
    });
    const when = `${b.date} ${hhmm(b.minute)}`;
    const rows: [string, string][] = [
      ['Mã', b.reference],
      ['Trạng thái', b.status],
      ['Ngày giờ', when],
      ['Số người', String(b.partySize)],
      ['Tên', b.name],
      ['Điện thoại', b.phone],
      ['Email', b.email],
      ['Dịp', b.occasion || '—'],
      ['Ghi chú', b.note || '—'],
    ];
    await transport.sendMail({
      from: `"${RESTAURANT.name} Website" <${user}>`,
      to,
      replyTo: b.email,
      subject: `Đặt bàn mới ${when} · ${b.partySize} người · ${b.name}`,
      text: rows.map(([k, v]) => `${k}: ${v}`).join('\n'),
      html: `<table cellpadding="6" style="font-family:sans-serif">${rows
        .map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`)
        .join('')}</table>`,
    });
  } catch (err) {
    console.error('[notify] gửi mail đặt bàn lỗi', b.reference, err);
  }
}
