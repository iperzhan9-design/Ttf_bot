import asyncio
import calendar
import html
import logging
import re
from datetime import datetime, timedelta, timezone

import feedparser
import httpx

from feeds import FEEDS


def clean(text, limit=500):
    text = html.unescape(re.sub(r"<[^>]+>", " ", text or ""))
    text = " ".join(text.split())
    return text if len(text) <= limit else text[:limit].rsplit(" ", 1)[0] + "…"


def image_of(entry):
    for key in ("media_content", "media_thumbnail", "enclosures"):
        for item in entry.get(key, []):
            url = item.get("url") or item.get("href")
            if url and not url.endswith((".mp3", ".mp4")):
                return url
    body = entry.get("summary", "") + "".join(c.get("value", "") for c in entry.get("content", []))
    found = re.search(r'<img[^>]+src="(https://[^"]+)"', body)
    return html.unescape(found.group(1)) if found else None


def parse(topic, raw, now=None):
    """Статьи из ленты не старше суток."""
    now = now or datetime.now(timezone.utc)
    for entry in feedparser.parse(raw).entries:
        stamp = entry.get("published_parsed") or entry.get("updated_parsed")
        link = entry.get("link", "")
        if not stamp or not link.startswith("https://"):
            continue
        published = datetime.fromtimestamp(calendar.timegm(stamp), timezone.utc)
        if now - published > timedelta(hours=24):
            continue
        yield {"url": link, "topic": topic, "title": clean(entry.get("title"), 200),
               "summary": clean(entry.get("summary")), "image": image_of(entry),
               "published": published}


async def fetch_all():
    items = []
    async with httpx.AsyncClient(timeout=20, follow_redirects=True,
                                 headers={"User-Agent": "NewsBot/1.0"}) as client:
        for topic, urls in FEEDS.items():
            for url in urls:
                try:
                    response = await client.get(url)
                    response.raise_for_status()
                    items.extend(parse(topic, response.content))
                except Exception as error:
                    logging.warning("Лента не открылась: %s (%s)", url, error)
    return items


async def translate(text, lang):
    """Бесплатный неофициальный переводчик Google. None, если перевести не вышло.

    Он часто отвечает «слишком много запросов», поэтому пробуем три раза.
    """
    if not text:
        return text
    for pause in (2, 5, None):
        try:
            async with httpx.AsyncClient(timeout=20) as client:
                response = await client.get(
                    "https://translate.googleapis.com/translate_a/single",
                    params={"client": "gtx", "sl": "auto", "tl": lang, "dt": "t", "q": text})
                response.raise_for_status()
                return "".join(part[0] for part in response.json()[0])
        except Exception as error:
            if pause is None:
                # без адреса запроса, чтобы не засорять логи текстом новости
                status = getattr(getattr(error, "response", None), "status_code", "")
                logging.warning("Перевод не получился: %s %s", type(error).__name__, status)
                return None
            await asyncio.sleep(pause)
