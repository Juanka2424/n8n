"""Bot de Telegram para monitorear precios P2P de Binance USDT/MXN."""
from __future__ import annotations

import json
import logging
import os
from pathlib import Path

from telegram import Update
from telegram.constants import ParseMode
from telegram.ext import Application, CommandHandler, ContextTypes

from binance_p2p import BinanceP2PError, get_top_prices

logging.basicConfig(
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    level=logging.INFO,
)
logger = logging.getLogger("binance-p2p-bot")
logging.getLogger("httpx").setLevel(logging.WARNING)

COMMISSION_RATE = 0.002  # 0.2% de comisión total
ALERT_MARGIN_THRESHOLD_PCT = 0.3  # alerta si margen neto > 0.3%
ALERT_INTERVAL_SECONDS = 30 * 60  # 30 minutos
SUBSCRIBERS_FILE = Path(__file__).resolve().parent / "subscribers.json"


def load_subscribers() -> set[int]:
    if SUBSCRIBERS_FILE.exists():
        try:
            return set(json.loads(SUBSCRIBERS_FILE.read_text(encoding="utf-8")))
        except (json.JSONDecodeError, ValueError):
            logger.warning("subscribers.json corrupto, reiniciando.")
    return set()


def save_subscribers(subs: set[int]) -> None:
    SUBSCRIBERS_FILE.write_text(json.dumps(sorted(subs)), encoding="utf-8")


def fmt_price(p: float) -> str:
    return f"${p:,.2f}"


def compute_margin(best_buy: float, best_sell: float) -> dict:
    spread = best_sell - best_buy
    spread_pct = (spread / best_buy) * 100 if best_buy else 0.0
    net_margin_pct = spread_pct - COMMISSION_RATE * 100
    return {
        "spread": spread,
        "spread_pct": spread_pct,
        "net_margin_pct": net_margin_pct,
    }


async def cmd_start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    chat_id = update.effective_chat.id
    subs = load_subscribers()
    if chat_id not in subs:
        subs.add(chat_id)
        save_subscribers(subs)
    await update.message.reply_text(
        "👋 Bot de monitoreo P2P Binance USDT/MXN activo.\n\n"
        "Comandos:\n"
        "  /precios  - Top 5 precios de compra y venta\n"
        "  /anuncios - Sugerencia de precios para tus anuncios\n"
        "  /margen   - Spread y margen neto actual\n"
        "  /stop     - Desactivar alertas en este chat\n\n"
        f"Recibirás una alerta automática cada {ALERT_INTERVAL_SECONDS // 60} min "
        f"cuando el margen neto supere {ALERT_MARGIN_THRESHOLD_PCT:.1f}%."
    )


async def cmd_stop(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    chat_id = update.effective_chat.id
    subs = load_subscribers()
    if chat_id in subs:
        subs.remove(chat_id)
        save_subscribers(subs)
        await update.message.reply_text("🔕 Alertas desactivadas en este chat.")
    else:
        await update.message.reply_text("Este chat no estaba suscrito a alertas.")


async def cmd_precios(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    try:
        prices = get_top_prices(rows=5)
    except BinanceP2PError as exc:
        await update.message.reply_text(f"⚠️ {exc}")
        return

    if not prices["buy"] or not prices["sell"]:
        await update.message.reply_text("⚠️ Binance no devolvió anuncios.")
        return

    lines = ["*📊 Top 5 USDT/MXN (Binance P2P)*", ""]
    lines.append("*🟢 Compra* (vendedores — el más barato primero):")
    for i, ad in enumerate(prices["buy"], 1):
        lines.append(f"  {i}. {fmt_price(ad['price'])} — {ad['advertiser']}")
    lines.append("")
    lines.append("*🔴 Venta* (compradores — el más caro primero):")
    for i, ad in enumerate(prices["sell"], 1):
        lines.append(f"  {i}. {fmt_price(ad['price'])} — {ad['advertiser']}")

    await update.message.reply_text("\n".join(lines), parse_mode=ParseMode.MARKDOWN)


async def cmd_anuncios(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    try:
        prices = get_top_prices(rows=1)
    except BinanceP2PError as exc:
        await update.message.reply_text(f"⚠️ {exc}")
        return

    if not prices["buy"] or not prices["sell"]:
        await update.message.reply_text("⚠️ Binance no devolvió anuncios.")
        return

    best_buy = prices["buy"][0]["price"]
    best_sell = prices["sell"][0]["price"]
    ad_compra = best_buy - 0.01
    ad_venta = best_sell + 0.01

    msg = (
        "*📌 Precios sugeridos para tus anuncios*\n\n"
        f"🟢 *Anuncio de COMPRA:* {fmt_price(ad_compra)}\n"
        f"    (mejor compra {fmt_price(best_buy)} − $0.01)\n\n"
        f"🔴 *Anuncio de VENTA:* {fmt_price(ad_venta)}\n"
        f"    (mejor venta {fmt_price(best_sell)} + $0.01)"
    )
    await update.message.reply_text(msg, parse_mode=ParseMode.MARKDOWN)


async def cmd_margen(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    try:
        prices = get_top_prices(rows=1)
    except BinanceP2PError as exc:
        await update.message.reply_text(f"⚠️ {exc}")
        return

    if not prices["buy"] or not prices["sell"]:
        await update.message.reply_text("⚠️ Binance no devolvió anuncios.")
        return

    best_buy = prices["buy"][0]["price"]
    best_sell = prices["sell"][0]["price"]
    m = compute_margin(best_buy, best_sell)

    msg = (
        "*💹 Margen actual USDT/MXN*\n\n"
        f"Mejor compra:  {fmt_price(best_buy)}\n"
        f"Mejor venta:   {fmt_price(best_sell)}\n"
        f"Spread:        {fmt_price(m['spread'])} ({m['spread_pct']:.3f}%)\n"
        f"Comisión:      {COMMISSION_RATE * 100:.2f}%\n"
        f"*Margen neto:  {m['net_margin_pct']:.3f}%*"
    )
    await update.message.reply_text(msg, parse_mode=ParseMode.MARKDOWN)


async def margin_alert_job(context: ContextTypes.DEFAULT_TYPE) -> None:
    subs = load_subscribers()
    if not subs:
        return

    try:
        prices = get_top_prices(rows=1)
    except BinanceP2PError as exc:
        logger.warning("No se pudo consultar Binance para alerta: %s", exc)
        return

    if not prices["buy"] or not prices["sell"]:
        return

    best_buy = prices["buy"][0]["price"]
    best_sell = prices["sell"][0]["price"]
    m = compute_margin(best_buy, best_sell)

    if m["net_margin_pct"] <= ALERT_MARGIN_THRESHOLD_PCT:
        return

    msg = (
        "🚨 *Alerta de margen P2P*\n\n"
        f"Margen neto: *{m['net_margin_pct']:.3f}%* "
        f"(umbral {ALERT_MARGIN_THRESHOLD_PCT:.1f}%)\n"
        f"Compra: {fmt_price(best_buy)}  |  Venta: {fmt_price(best_sell)}\n"
        f"Spread: {m['spread_pct']:.3f}%"
    )
    for chat_id in list(subs):
        try:
            await context.bot.send_message(chat_id, msg, parse_mode=ParseMode.MARKDOWN)
        except Exception:
            logger.exception("No se pudo enviar alerta a %s", chat_id)


def main() -> None:
    token = os.environ.get("TELEGRAM_TOKEN")
    if not token:
        raise SystemExit(
            "Falta la variable de entorno TELEGRAM_TOKEN. "
            "Obtén un token con @BotFather y expórtalo antes de iniciar."
        )

    app = Application.builder().token(token).build()

    app.add_handler(CommandHandler("start", cmd_start))
    app.add_handler(CommandHandler("stop", cmd_stop))
    app.add_handler(CommandHandler("precios", cmd_precios))
    app.add_handler(CommandHandler("anuncios", cmd_anuncios))
    app.add_handler(CommandHandler("margen", cmd_margen))

    if app.job_queue is None:
        raise SystemExit(
            "JobQueue no disponible. Instala con: "
            "pip install 'python-telegram-bot[job-queue]'"
        )

    app.job_queue.run_repeating(
        margin_alert_job,
        interval=ALERT_INTERVAL_SECONDS,
        first=ALERT_INTERVAL_SECONDS,
        name="margin_alert",
    )

    logger.info("Bot iniciado. Esperando comandos...")
    app.run_polling(allowed_updates=Update.ALL_TYPES)


if __name__ == "__main__":
    main()
