require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Bot, InlineKeyboard } = require('grammy');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const BOT_TOKEN = process.env.BOT_TOKEN;
const ADMIN_CHAT_ID = process.env.ADMIN_CHAT_ID;

if (!BOT_TOKEN || !ADMIN_CHAT_ID) {
  console.error('Ошибка: проверь BOT_TOKEN и ADMIN_CHAT_ID в файле .env');
  process.exit(1);
}

const bot = new Bot(BOT_TOKEN);

// 1. Маршрут приёма анкеты на вступление
app.post('/api/apply', async (req, res) => {
  const { nickname, name, age, contact, source, about } = req.body;

  if (!nickname || !name || !age || !contact || !source || !about) {
    return res.status(400).json({
      ok: false,
      error: 'Заполните все обязательные поля анкеты',
    });
  }

  const text = [
    '📩 <b>Новая заявка на Xenoras</b>',
    '',
    `<b>Ник в игре:</b> <code>${escapeHtml(nickname)}</code>`,
    `<b>Имя:</b> ${escapeHtml(name)}`,
    `<b>Возраст:</b> ${escapeHtml(age)}`,
    `<b>Контакт (DS/TG):</b> <code>${escapeHtml(contact)}</code>`,
    `<b>Откуда узнал:</b> ${escapeHtml(source)}`,
    `<b>О себе:</b> ${escapeHtml(about)}`,
  ].join('\n');

  const safeNick = String(nickname).replace(/:/g, '_').slice(0, 48);
  const keyboard = new InlineKeyboard()
    .text('✅ Принять', `approve:${safeNick}`)
    .text('❌ Отклонить', `reject:${safeNick}`);

  try {
    await bot.api.sendMessage(ADMIN_CHAT_ID, text, {
      parse_mode: 'HTML',
      reply_markup: keyboard,
    });

    return res.json({ ok: true, message: 'Заявка отправлена!' });
  } catch (err) {
    console.error('Ошибка отправки заявки в Telegram:', err.message);
    return res.status(500).json({ ok: false, error: 'Не удалось отправить заявку' });
  }
});

// 2. Маршрут обращений (если понадобится отправить через API)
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

    return res.json({ ok: true, message: 'Обращение отправлено!' });
  } catch (err) {
    console.error('Ошибка отправки обращения в Telegram:', err.message);
    return res.status(500).json({ ok: false, error: 'Не удалось отправить обращение' });
  }
});

// Команда /start для проверки живого бота
bot.command('start', async (ctx) => {
  await ctx.reply(
    'Бот заявок <b>Xenoras</b> активен. Новые анкеты с сайта приходят сюда с кнопками модерации.',
    { parse_mode: 'HTML' }
  );
});

// Обработка нажатий на кнопки модерации
bot.on('callback_query:data', async (ctx) => {
  const [action, nick] = ctx.callbackQuery.data.split(':');
  const baseText = (ctx.callbackQuery.message?.text || '').replace(
    /\n\n(🟢 Статус:.*|🔴 Статус:.*)$/s,
    ''
  );

  if (action === 'approve') {
    await ctx.editMessageText(`${baseText}\n\n🟢 Статус: ПРИНЯТ (${nick})`);
    await ctx.answerCallbackQuery({ text: `Игрок ${nick} одобрен!` });
  } else if (action === 'reject') {
    await ctx.editMessageText(`${baseText}\n\n🔴 Статус: ОТКЛОНЁН`);
    await ctx.answerCallbackQuery({ text: 'Заявка отклонена' });
  }
});

bot.catch((err) => {
  const ctx = err.ctx;
  console.error(`Ошибка бота при обработке обновления ${ctx?.update?.update_id ?? ''}:`, err.error);
});

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Красивый запуск HTTP-сервера и long polling бота
async function startServices() {
  await new Promise((resolve) => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`[API] HTTP-сервер Xenoras запущен на порту ${PORT}`);
      resolve();
    });
  });

  await bot.start({
    onStart: (botInfo) => {
      console.log(`[BOT] Telegram-бот @${botInfo.username} успешно запущен`);
    },
  });
}

startServices().catch((err) => {
  console.error('[FATAL] Ошибка запуска сервисов:', err);
  process.exit(1);
});

process.on('SIGINT', () => {
  bot.stop();
  process.exit(0);
});

process.on('SIGTERM', () => {
  bot.stop();
  process.exit(0);
});