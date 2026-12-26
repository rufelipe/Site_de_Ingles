import json
import re
import sys
import unicodedata
import uuid
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))
import app


def normalize_word(value):
    plain = unicodedata.normalize("NFKD", str(value or "").strip().lower())
    plain = "".join(char for char in plain if not unicodedata.combining(char))
    return re.sub(r"[^a-z'-]", "", plain)


def ensure_schema(db):
    db.execute("""CREATE TABLE IF NOT EXISTS daily_words (
        id TEXT PRIMARY KEY, word_date TEXT NOT NULL UNIQUE,
        word TEXT NOT NULL, word_normalized TEXT NOT NULL UNIQUE,
        translation TEXT NOT NULL, pronunciation TEXT NOT NULL,
        part_of_speech TEXT NOT NULL, meaning TEXT NOT NULL,
        usage_context TEXT NOT NULL, example_sentence TEXT NOT NULL,
        example_translation TEXT NOT NULL, curiosities TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )""")


def main():
    today = datetime.now(ZoneInfo("America/Sao_Paulo")).date().isoformat()
    with app.connect() as db:
        ensure_schema(db)
        existing = db.execute("SELECT word FROM daily_words WHERE word_date=%s", (today,)).fetchone()
        if existing:
            print("A Palavra do Dia já foi criada:", existing["word"])
            return
        used = [row["word"] for row in db.execute("SELECT word FROM daily_words ORDER BY created_at DESC").fetchall()]
        used.extend(row["word"] for row in db.execute("SELECT title AS word FROM notifications WHERE notification_type='word_of_day'").fetchall())
        exclusions = ", ".join(used[-1200:]) or "nenhuma"
        prompt = (
            "Escolha aleatoriamente uma palavra útil em inglês para estudantes brasileiros de nível iniciante ou intermediário. "
            "Não escolha nenhuma palavra já utilizada: " + exclusions + ". "
            "Escolha apenas uma palavra inglesa comum, sem nomes próprios, e responda somente JSON válido com as chaves: "
            "word, translation, pronunciation (IPA), part_of_speech, meaning (explicação simples em português), "
            "usage_context (situação em que se usa), example_sentence (frase natural em inglês), "
            "example_translation (tradução brasileira) e curiosities (curiosidade linguística ou dica de uso). "
            "Não inclua markdown. Mantenha cada explicação curta, clara e correta."
        )
        last_error = None
        for attempt in range(7):
            try:
                result = app.gemini_json_response([{"text": prompt}], temperature=0.9, max_tokens=650, timeout=35)
                word = str(result.get("word", "")).strip()
                normalized = normalize_word(word)
                fields = {
                    "translation": str(result.get("translation", "")).strip(),
                    "pronunciation": str(result.get("pronunciation", "")).strip(),
                    "part_of_speech": str(result.get("part_of_speech", "")).strip(),
                    "meaning": str(result.get("meaning", "")).strip(),
                    "usage_context": str(result.get("usage_context", "")).strip(),
                    "example_sentence": str(result.get("example_sentence", "")).strip(),
                    "example_translation": str(result.get("example_translation", "")).strip(),
                    "curiosities": str(result.get("curiosities", "")).strip(),
                }
                if not normalized or any(not value for value in fields.values()):
                    raise ValueError("A IA retornou campos incompletos.")
                if normalized in {normalize_word(item) for item in used}:
                    prompt += " IMPORTANTE: a palavra " + word + " já foi usada. Escolha outra palavra inédita."
                    continue
                db.execute("""INSERT INTO daily_words(
                    id,word_date,word,word_normalized,translation,pronunciation,part_of_speech,
                    meaning,usage_context,example_sentence,example_translation,curiosities
                ) VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""", (
                    uuid.uuid4().hex, today, word, normalized, fields["translation"], fields["pronunciation"],
                    fields["part_of_speech"], fields["meaning"], fields["usage_context"],
                    fields["example_sentence"], fields["example_translation"], fields["curiosities"]
                ))
                body = (
                    f"Pronúncia: {fields['pronunciation']} · {fields['part_of_speech']}\n"
                    f"Significado: {fields['meaning']}\nTradução: {fields['translation']}\n"
                    f"Quando usar: {fields['usage_context']}\nExemplo: {fields['example_sentence']}\n"
                    f"Tradução: {fields['example_translation']}\nCuriosidade: {fields['curiosities']}"
                )
                students = db.execute("SELECT id FROM users WHERE role='student' AND active=1").fetchall()
                for student in students:
                    app.create_user_notification(db, student["id"], "word_of_day", word, body, "/", "automatic-daily-word")
                print(f"Palavra do Dia publicada em {today}: {word}; notificações: {len(students)}")
                return
            except Exception as error:
                last_error = error
                print(f"Tentativa {attempt + 1} falhou:", repr(error))
        raise RuntimeError("Não foi possível gerar uma palavra inédita após 7 tentativas.") from last_error


if __name__ == "__main__":
    main()
