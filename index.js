require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Bot, InlineKeyboard } = require('grammy');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const bot = new Bot(process.env.BOT_TOKEN);
const ADMIN_CHAT_ID = process.env.ADMIN_CHAT_ID;

// 1. Маршрут, куда сайт будет слать заявку
app.post('/api/apply', async (req, res) => {
  const { nick, discord, age, about } = req.body;

  if (!nick || !discord) {
    return res.status(400).json({ ok: false, error: 'Укажи ник и Discord' });
  }

  const text = [
    '📩 <b>Новая заявка на Xenoras</b>',
    '',
    `<b>Ник:</b> <code>${escapeHtml(nick)}</code>`,
    `<b>Discord:</b> <code>${escapeHtml(discord)}</code>`,
    `<b>Возраст:</b> ${escapeHtml(age || 'не указан')}`,
    `<b>О себе:</b> ${escapeHtml(about || '—')}`,
  ].join('\n');

  const keyboard = new InlineKeyboard()
    .text('✅ Принять', `approve:${nick}`)
    .text('❌ Отклонить', `reject:${nick}`);

  try {
    await bot.api.sendMessage(ADMIN_CHAT_ID, text, {
      parse_mode: 'HTML',
      reply_markup: keyboard,
    });

    res.json({ ok: true, message: 'Заявка отправлена!' });
  } catch (err) {
    console.error('Ошибка отправки в Telegram:', err.message);
    res.status(500).json({ ok: false, error: 'Не удалось отправить заявку' });
  }
});

app.post('/api/support', async (req, res) => {
  const { nick, topic, message } = req.body;

  if (!nick || !message) {
    return res.status(400).json({ ok: false, error: 'Укажи ник и сообщение' });
  }

  const text = [
    '🛠 <b>Обращение с сайта Xenoras</b>',
    '',
    `<b>Ник:</b> <code>${escapeHtml(nick)}</code>`,
    `<b>Тема:</b> ${escapeHtml(topic || 'Другое')}`,
    `<b>Сообщение:</b> ${escapeHtml(message)}`,
  ].join('\n');

  try {
    await bot.api.sendMessage(ADMIN_CHAT_ID, text, {
      parse_mode: 'HTML',
    });

    res.json({ ok: true, message: 'Обращение отправлено!' });
  } catch (err) {
    console.error('Ошибка отправки в Telegram:', err.message);
    res.status(500).json({ ok: false, error: 'Не удалось отправить обращение' });
  }
});

// 2. Обработка нажатий на кнопки в Telegram
bot.on('callback_query:data', async (ctx) => {
  const [action, nick] = ctx.callbackQuery.data.split(':');
  const originalText = ctx.callbackQuery.message.text;

  if (action === 'approve') {
    // Позже сюда добавим RCON-команду: /whitelist add ${nick}
    await ctx.editMessageText(`${originalText}\n\n🟢 Статус: ПРИНЯТ (${nick})`);
    await ctx.answerCallbackQuery({ text: `Игрок ${nick} одобрен!` });
  }

  if (action === 'reject') {
    await ctx.editMessageText(`${originalText}\n\n🔴 Статус: ОТКЛОНЁН`);
    await ctx.answerCallbackQuery({ text: 'Заявка отклонена' });
  }
});

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Запускаем бота и сервер
bot.start();
app.listen(PORT, () => {
  console.log(`Бэкенд Xenoras запущен: http://localhost:${PORT}`);
});