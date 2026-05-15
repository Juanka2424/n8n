# Bot de Telegram — Binance P2P USDT/MXN

Monitor de precios P2P de Binance (USDT/MXN) en Telegram. Consulta los mejores precios, sugiere a qué precio publicar tus anuncios, calcula tu margen neto y te alerta automáticamente cuando hay oportunidad.

## Funcionalidades

| Comando | Descripción |
|---------|-------------|
| `/start` | Activa el bot y suscribe el chat a las alertas automáticas |
| `/precios` | Muestra los **5 mejores precios de compra y venta** en Binance P2P |
| `/anuncios` | Sugiere precios para tus anuncios: **compra = mejor − $0.01**, **venta = mejor + $0.01** |
| `/margen` | Muestra spread y **margen neto** ya descontando 0.2% de comisión |
| `/stop` | Desactiva las alertas automáticas en este chat |

Además, cada **30 minutos** el bot revisa el mercado y envía una alerta a los chats suscritos cuando el **margen neto supera 0.3%**.

## 1. Crear el bot en BotFather

1. Abre Telegram y busca [`@BotFather`](https://t.me/BotFather).
2. Envía `/newbot` y sigue las instrucciones:
   - Asígnale un nombre (por ejemplo: `Mi Monitor P2P`).
   - Asígnale un username terminado en `bot` (por ejemplo: `mi_p2p_mx_bot`).
3. BotFather te devolverá un **token** con este formato:
   ```
   123456789:AAH-EXAMPLE-EXAMPLE-EXAMPLE
   ```
4. (Opcional) Envía `/setcommands` a BotFather, elige tu bot y pega:
   ```
   precios - Top 5 precios de compra y venta
   anuncios - Sugerencia de precios para mis anuncios
   margen - Spread y margen neto actual
   stop - Desactivar alertas automáticas
   ```

> ⚠️ Guarda el token en privado: cualquiera que lo tenga puede controlar tu bot.

## 2. Instalación

Requiere **Python 3.10+**.

```bash
cd binance-p2p-telegram-bot
python3 -m venv .venv
source .venv/bin/activate          # En Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

## 3. Configurar el token

Opción A — variable de entorno temporal:

```bash
export TELEGRAM_TOKEN="123456789:AAH-tu-token-aquí"
```

Opción B — archivo `.env` (necesitas cargarlo manualmente o con `python-dotenv`):

```bash
cp .env.example .env
# Edita .env y coloca tu token real
export $(grep -v '^#' .env | xargs)   # carga las variables en la shell
```

## 4. Ejecutar el bot

```bash
python bot.py
```

Deberías ver:

```
INFO - binance-p2p-bot - Bot iniciado. Esperando comandos...
```

Abre tu bot en Telegram y envía `/start`. A partir de ese momento ese chat recibirá las alertas automáticas.

## 5. Mantenerlo corriendo

### Con `screen` o `tmux`

```bash
screen -S p2pbot
export TELEGRAM_TOKEN="..."
python bot.py
# Ctrl+A, D para desconectar; `screen -r p2pbot` para volver
```

### Con `systemd` (Linux)

Crea `/etc/systemd/system/p2pbot.service`:

```ini
[Unit]
Description=Binance P2P Telegram Bot
After=network-online.target

[Service]
User=tuusuario
WorkingDirectory=/ruta/a/binance-p2p-telegram-bot
Environment=TELEGRAM_TOKEN=123456789:AAH...
ExecStart=/ruta/a/binance-p2p-telegram-bot/.venv/bin/python bot.py
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Luego:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now p2pbot
sudo journalctl -u p2pbot -f
```

## Notas técnicas

- El bot consulta el endpoint público de Binance P2P: `https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search`. No requiere API key.
- Los chats suscritos se persisten en `subscribers.json` (ignorado por git).
- "Mejor precio de compra" = anuncio más barato de la pestaña *Comprar USDT* (vendedor más económico).
- "Mejor precio de venta" = anuncio más caro de la pestaña *Vender USDT* (comprador que paga más).
- El margen neto se calcula como `(venta − compra) / compra × 100 − 0.2%`. Ajusta `COMMISSION_RATE` y `ALERT_MARGIN_THRESHOLD_PCT` al inicio de `bot.py` si necesitas otros valores.

## Estructura

```
binance-p2p-telegram-bot/
├── bot.py              # Bot principal + comandos + job de alertas
├── binance_p2p.py      # Cliente HTTP para la API P2P de Binance
├── requirements.txt    # Dependencias
├── .env.example        # Plantilla de variables de entorno
└── README.md
```
