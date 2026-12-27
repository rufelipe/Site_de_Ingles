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
    db.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS birth_date TEXT NOT NULL DEFAULT ''")
    db.execute("""CREATE TABLE IF NOT EXISTS daily_words (
        id TEXT PRIMARY KEY, word_date TEXT NOT NULL UNIQUE,
        word TEXT NOT NULL, word_normalized TEXT NOT NULL UNIQUE,
        translation TEXT NOT NULL, pronunciation TEXT NOT NULL,
        part_of_speech TEXT NOT NULL, meaning TEXT NOT NULL,
        usage_context TEXT NOT NULL, example_sentence TEXT NOT NULL,
        example_translation TEXT NOT NULL, curiosities TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )""")


def easter_sunday(year):
    """Calcula o domingo de Páscoa pelo calendário gregoriano."""
    a = year % 19
    b, c = divmod(year, 100)
    d, e = divmod(b, 4)
    f = (b + 8) // 25
    g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i, k = divmod(c, 4)
    l = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * l) // 451
    month = (h + l - 7 * m + 114) // 31
    day = (h + l - 7 * m + 114) % 31 + 1
    from datetime import date
    return date(year, month, day)


def brazilian_commemorative_date(today):
    """Datas nacionais e celebrações amplamente observadas no Brasil."""
    from datetime import date, timedelta
    year = today.year
    easter = easter_sunday(year)

    def second_sunday(month):
        first = date(year, month, 1)
        first_sunday = 1 + ((6 - first.weekday()) % 7)
        return date(year, month, first_sunday + 7)

    fixed = {
        (1, 1): "Confraternização Universal",
        (3, 8): "Dia Internacional da Mulher",
        (4, 19): "Dia dos Povos Indígenas",
        (4, 21): "Tiradentes",
        (4, 22): "Dia da Terra",
        (5, 1): "Dia do Trabalho",
        (5, 13): "Abolição da Escravatura",
        (6, 5): "Dia Mundial do Meio Ambiente",
        (6, 12): "Dia dos Namorados",
        (8, 11): "Dia do Estudante",
        (9, 7): "Independência do Brasil",
        (10, 12): "Dia das Crianças e Nossa Senhora Aparecida",
        (10, 15): "Dia dos Professores",
        (10, 31): "Halloween",
        (11, 2): "Finados",
        (11, 15): "Proclamação da República",
        (11, 20): "Dia da Consciência Negra",
        (12, 24): "Véspera de Natal",
        (12, 25): "Natal",
        (12, 31): "Véspera de Ano Novo",
    }
    if (today.month, today.day) in fixed:
        return fixed[(today.month, today.day)]

    movable = {
        easter - timedelta(days=48): "Segunda-feira de Carnaval",
        easter - timedelta(days=47): "Carnaval",
        easter - timedelta(days=2): "Sexta-feira Santa",
        easter: "Páscoa",
        easter + timedelta(days=60): "Corpus Christi",
        second_sunday(5): "Dia das Mães",
        second_sunday(8): "Dia dos Pais",
    }
    return movable.get(today)


def publish_brazilian_holiday_notice(db, today):
    holiday_name = brazilian_commemorative_date(today)
    if not holiday_name:
        return

    marker = "automatic-brazilian-date-" + today.isoformat()
    already_published = db.execute(
        "SELECT id FROM notifications WHERE created_by=%s LIMIT 1", (marker,)
    ).fetchone()
    if already_published:
        print("Aviso da data comemorativa já publicado:", holiday_name)
        return

    prompt = (
        "Crie uma mensagem curta, acolhedora e apropriada para alunos de uma escola de inglês no Brasil "
        "sobre a data comemorativa brasileira: " + holiday_name + ". "
        "Escreva em português brasileiro, com felicitação ou reflexão respeitosa conforme a ocasião. "
        "Não invente fatos históricos, não faça propaganda e não mencione que foi escrita por IA. "
        "Retorne somente JSON válido com a chave body, contendo de 2 a 4 frases."
    )
    try:
        generated = app.gemini_json_response(
            [{"text": prompt}], temperature=0.7, max_tokens=250, timeout=25
        )
        title = holiday_name[:120]
        body = str(generated.get("body", "")).strip()[:2500]
        if not body:
            raise ValueError("A IA retornou um aviso incompleto.")
    except Exception as error:
        print("Não foi possível gerar o texto comemorativo com IA; usando mensagem padrão:", repr(error))
        title = holiday_name
        body = (
            "A Wiseman deseja a todos um dia especial, cheio de bons momentos. "
            "Que esta data seja uma oportunidade para celebrar, aprender e compartilhar coisas boas!"
        )

    students = db.execute(
        "SELECT id FROM users WHERE role='student' AND active=1"
    ).fetchall()
    for student in students:
        app.create_user_notification(
            db, student["id"], "notice", title, body, "/", marker
        )
    print(
        f"Aviso comemorativo publicado: {holiday_name}; notificações: {len(students)}"
    )


def publish_student_birthday_greetings(db, today):
    """Publica uma felicitação individual para cada aluno aniversariante, uma vez por ano."""
    month_day = today.strftime("%m-%d")
    students = db.execute(
        "SELECT id,name FROM users WHERE role='student' AND active=1 AND SUBSTRING(birth_date FROM 6 FOR 5)=%s",
        (month_day,)
    ).fetchall()
    for student in students:
        marker = "automatic-birthday-" + today.isoformat() + "-" + str(student["id"])
        exists = db.execute("SELECT id FROM notifications WHERE created_by=%s LIMIT 1", (marker,)).fetchone()
        if exists:
            continue
        first_name = str(student["name"] or "").strip().split()[0] if student["name"] else ""
        prompt = (
            "Escreva uma felicitação de aniversário curta, carinhosa e personalizada para um aluno chamado "
            + first_name + " de uma escola de inglês chamada Wiseman. "
            "Escreva em português brasileiro, com uma saudação curta em inglês (Happy Birthday), "
            "deseje alegria, saúde, conquistas e aprendizado, sem mencionar idade. "
            "Finalize com a assinatura \"Com carinho, equipe Wiseman! 💜\". "
            "Retorne somente JSON válido com a chave body, contendo 2 ou 3 frases."
        )
        try:
            generated = app.gemini_json_response(
                [{"text": prompt}], temperature=0.8, max_tokens=220, timeout=25
            )
            body = str(generated.get("body", "")).strip()[:2500]
            if not body:
                raise ValueError("A IA retornou uma felicitação vazia.")
        except Exception as error:
            print("Falha ao gerar felicitação de aniversário com IA; usando texto padrão:", repr(error))
            body = (
                "Happy Birthday, " + (first_name or "dear student") + "! "
                "A equipe Wiseman deseja a você um dia cheio de alegria, carinho e momentos especiais. "
                "Com carinho, equipe Wiseman! 💜"
            )
        title = "Feliz aniversário, " + (first_name or "aluno") + "!"
        app.create_user_notification(db, student["id"], "birthday", title, body, "/", marker)
        print("Felicitação de aniversário publicada para:", student["name"])


def cleanup_previous_daily_word(db):
    """Remove a Palavra do Dia publicada para os alunos; mantém o histórico para evitar repetições."""
    deleted = db.execute(
        "DELETE FROM notifications WHERE notification_type='word_of_day' AND created_by='automatic-daily-word'"
    ).rowcount
    print(f"Palavra do Dia anterior removida do painel de alunos; notificações removidas: {deleted}")


def main():
    if "--cleanup" in sys.argv[1:]:
        with app.connect() as db:
            ensure_schema(db)
            cleanup_previous_daily_word(db)
            db.commit()
        return

    today = datetime.now(ZoneInfo("America/Sao_Paulo")).date()
    with app.connect() as db:
        ensure_schema(db)
        # As felicitações individuais são processadas antes dos avisos gerais e da Palavra do Dia.
        publish_student_birthday_greetings(db, today)
        # O aviso comemorativo é processado mesmo quando a Palavra do Dia já existe.
        publish_brazilian_holiday_notice(db, today)
        # Confirma felicitações e avisos antes da geração da palavra, que pode falhar por indisponibilidade da IA.
        db.commit()

        today_text = today.isoformat()
        existing = db.execute(
            "SELECT word FROM daily_words WHERE word_date=%s", (today_text,)
        ).fetchone()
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
                    uuid.uuid4().hex, today_text, word, normalized, fields["translation"], fields["pronunciation"],
                    fields["part_of_speech"], fields["meaning"], fields["usage_context"],
                    fields["example_sentence"], fields["example_translation"], fields["curiosities"]
                ))
                body = (
                    f"Pronúncia: {fields['pronunciation']} · {fields['part_of_speech']}\\n"
                    f"Significado: {fields['meaning']}\\nTradução: {fields['translation']}\\n"
                    f"Quando usar: {fields['usage_context']}\\nExemplo: {fields['example_sentence']}\\n"
                    f"Tradução: {fields['example_translation']}\\nCuriosidade: {fields['curiosities']}"
                )
                students = db.execute("SELECT id FROM users WHERE role='student' AND active=1").fetchall()
                for student in students:
                    app.create_user_notification(db, student["id"], "word_of_day", word, body, "/", "automatic-daily-word")
                print(f"Palavra do Dia publicada em {today_text}: {word}; notificações: {len(students)}")
                return
            except Exception as error:
                last_error = error
                print(f"Tentativa {attempt + 1} falhou:", repr(error))
        raise RuntimeError("Não foi possível gerar uma palavra inédita após 7 tentativas.") from last_error


if __name__ == "__main__":
    main()
