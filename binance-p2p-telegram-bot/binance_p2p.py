"""Cliente para la API pública de Binance P2P (USDT/MXN)."""
from __future__ import annotations

import requests

BINANCE_P2P_URL = "https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search"

DEFAULT_HEADERS = {
    "Content-Type": "application/json",
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json",
    "Origin": "https://p2p.binance.com",
    "Referer": "https://p2p.binance.com/",
}


class BinanceP2PError(RuntimeError):
    pass


def fetch_p2p_ads(
    trade_type: str,
    *,
    asset: str = "USDT",
    fiat: str = "MXN",
    rows: int = 10,
    timeout: int = 10,
) -> list[dict]:
    """Devuelve los anuncios P2P de Binance ordenados como los muestra el sitio.

    trade_type:
      - "BUY"  → anuncios de personas VENDIENDO USDT (los que compras tú).
                 Vienen ordenados de menor a mayor precio (el mejor = más barato).
      - "SELL" → anuncios de personas COMPRANDO USDT (los que les vendes tú).
                 Vienen ordenados de mayor a menor precio (el mejor = más caro).
    """
    if trade_type not in ("BUY", "SELL"):
        raise ValueError("trade_type debe ser 'BUY' o 'SELL'")

    payload = {
        "fiat": fiat,
        "asset": asset,
        "tradeType": trade_type,
        "page": 1,
        "rows": rows,
        "payTypes": [],
        "publisherType": None,
        "merchantCheck": False,
    }

    try:
        resp = requests.post(
            BINANCE_P2P_URL, json=payload, headers=DEFAULT_HEADERS, timeout=timeout
        )
        resp.raise_for_status()
    except requests.RequestException as exc:
        raise BinanceP2PError(f"Fallo de red al consultar Binance: {exc}") from exc

    data = resp.json()
    if data.get("code") != "000000":
        raise BinanceP2PError(f"Respuesta no exitosa de Binance: {data.get('message')}")

    ads = []
    for item in data.get("data", []) or []:
        adv = item.get("adv", {})
        advertiser = item.get("advertiser", {})
        try:
            ads.append(
                {
                    "price": float(adv["price"]),
                    "advertiser": advertiser.get("nickName", "?"),
                    "min_amount": float(adv.get("minSingleTransAmount") or 0),
                    "max_amount": float(adv.get("dynamicMaxSingleTransAmount") or 0),
                    "available": float(adv.get("surplusAmount") or 0),
                }
            )
        except (KeyError, TypeError, ValueError):
            continue
    return ads


def get_top_prices(rows: int = 5) -> dict:
    """Atajo: obtiene los mejores anuncios de compra y de venta."""
    return {
        "buy": fetch_p2p_ads("BUY", rows=rows),
        "sell": fetch_p2p_ads("SELL", rows=rows),
    }
