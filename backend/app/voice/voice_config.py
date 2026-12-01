"""Gnani voice configuration and the verified language/voice catalogue.

Everything here was taken from the Gnani (Vachana) API documentation at docs.gnani.ai, checked on
1 Dec 2026 (the docs say "last verified 5 Aug 2026"):

* Base URL https://api.vachana.ai, auth header ``X-API-Key-ID``.
* STT REST  POST /stt/v3 (multipart ``audio_file``), Prisma v2.5 / v3.0, max 30 s per clip,
  WAV/MP3/OGG/FLAC/AAC/M4A, resampled server side to 16 kHz mono.
* TTS REST  POST /api/v1/tts/inference (JSON), Timbre v2.5 / v3.0, returns raw audio bytes.
* Documented rate limit: "Only 1 active request is allowed at a time" (429 RATE_LIMITED).
* Pricing is not published in the API docs, so cost estimates are only produced when the operator
  sets GNANI_*_COST_PER_MINUTE.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    return default if raw is None else raw.strip().lower() in {"1", "true", "yes", "on"}


def _env_float(name: str) -> float | None:
    raw = os.getenv(name)
    try:
        return float(raw) if raw else None
    except ValueError:
        return None


@dataclass(frozen=True)
class Language:
    id: str  # SkillSprint id, stored in user preferences
    label: str
    native: str
    stt_language_code: str  # Prisma language_code
    stt_format: str  # Prisma "format"
    tts_language: str  # Timbre "language"
    reply_instruction: str  # how the mentor should write when this language is chosen


# Both Prisma (STT) and Timbre (TTS) document these ten Indian languages. Hinglish is TTS "hi-en";
# for STT we send Hindi+English with format=codemix (Prisma v3.0 only), which keeps English words
# (SQL, JOIN, PostgreSQL) in Latin script.
LANGUAGES: dict[str, Language] = {
    lang.id: lang
    for lang in [
        Language("en", "English", "English", "en-IN", "verbatim", "en-IN", "Reply in English."),
        Language("hi", "Hindi", "हिन्दी", "hi-IN", "verbatim", "hi-IN", "Reply in Hindi using Devanagari script. Keep technical terms such as SQL, JOIN and GROUP BY in English."),
        Language("hinglish", "Hinglish", "Hinglish", "hi-IN,en-IN", "codemix", "hi-en", "Reply in Hinglish: conversational Hindi written in Latin script, mixed naturally with English technical terms."),
        Language("bn", "Bengali", "বাংলা", "bn-IN", "verbatim", "bn-IN", "Reply in Bengali. Keep technical terms in English."),
        Language("ta", "Tamil", "தமிழ்", "ta-IN", "verbatim", "ta-IN", "Reply in Tamil. Keep technical terms in English."),
        Language("te", "Telugu", "తెలుగు", "te-IN", "verbatim", "te-IN", "Reply in Telugu. Keep technical terms in English."),
        Language("kn", "Kannada", "ಕನ್ನಡ", "kn-IN", "verbatim", "kn-IN", "Reply in Kannada. Keep technical terms in English."),
        Language("ml", "Malayalam", "മലയാളം", "ml-IN", "verbatim", "ml-IN", "Reply in Malayalam. Keep technical terms in English."),
        Language("mr", "Marathi", "मराठी", "mr-IN", "verbatim", "mr-IN", "Reply in Marathi. Keep technical terms in English."),
        Language("gu", "Gujarati", "ગુજરાતી", "gu-IN", "verbatim", "gu-IN", "Reply in Gujarati. Keep technical terms in English."),
        Language("pa", "Punjabi", "ਪੰਜਾਬੀ", "pa-IN", "verbatim", "pa-IN", "Reply in Punjabi. Keep technical terms in English."),
    ]
}

# Timbre v3.0: 34 voices, each documented as speaking all ten languages. Names are case-sensitive.
V3_FEMALE = ["Anitasingh", "Chetana", "Kalpana", "Lakshmi", "Lakshmidevi", "Neelam", "Priyasharm", "Rajni", "Rekha", "Riyaa", "Shivani", "Shruthi", "Sneha", "Sohini", "Sunaina", "Swathi", "Tarika", "Vasudha"]
V3_MALE = ["Arko", "Avinash", "Devansh", "Harshad", "Mahendra", "Manjunath", "Nitin", "Prakash", "Rahulmehta", "Rajeev", "Rakesh", "Santosh", "Shubham", "Vikramdasu", "Vinod", "Yashraj"]

# Timbre v2.5: voices are tied to a preferred language.
V25_VOICES: dict[str, list[str]] = {
    "en-IN": ["Kaveri", "Trupti", "Devika", "Pranav", "Shlok", "Girish"],
    "hi-IN": ["Nalini", "Bhavna", "Yashvi", "Urmila", "Jwala", "Chitra", "Ambuja", "Deepak", "Roopesh", "Vikrant", "Hemraj", "Jalaj", "Omkar"],
    "hi-en": ["Poorvi"],
    "ta-IN": ["Asmita", "Trisha", "Brinda", "Vedika", "Noopur"],
    "te-IN": ["Suhana", "Lehara", "Lavanya", "Yukti", "Varuni"],
    "kn-IN": ["Saanvi", "Kavin"],
    "ml-IN": ["Reshma", "Riyaan"],
    "mr-IN": ["Zahira", "Ishaan"],
    "bn-IN": ["Kirra", "Dhruva"],
    "gu-IN": ["Falak", "Veera"],
    "pa-IN": ["Mehuli", "Zayan"],
}

# Speeds each model accepts (docs: v3.0 supports 0.8 / 1.0 / 1.2; v2.5 accepts 0.85-1.15).
SPEEDS = {"timbre-v3.0": [0.8, 1.0, 1.2], "timbre-v2.5": [0.85, 1.0, 1.15]}

# Domain words passed to Prisma v3.0 "keyterms" so technical vocabulary is recognised.
SQL_KEYTERMS = [
    "SQL", "PostgreSQL", "MySQL", "SQLite", "SELECT", "WHERE", "GROUP BY", "ORDER BY", "HAVING", "JOIN",
    "LEFT JOIN", "INNER JOIN", "subquery", "CTE", "window function", "ROW_NUMBER", "PARTITION BY",
    "aggregate", "COUNT", "SUM", "AVG", "NULL", "primary key", "foreign key", "index", "schema",
    "Power BI", "Tableau", "Excel", "Python", "pandas", "data analyst", "SkillSprint", "SkillProof",
]


@dataclass(frozen=True)
class VoiceSettings:
    api_key: str | None = field(default_factory=lambda: os.getenv("GNANI_API_KEY") or None)
    base_url: str = field(default_factory=lambda: os.getenv("GNANI_BASE_URL", "https://api.vachana.ai").rstrip("/"))
    stt_endpoint_override: str | None = field(default_factory=lambda: os.getenv("GNANI_STT_ENDPOINT") or None)
    tts_endpoint_override: str | None = field(default_factory=lambda: os.getenv("GNANI_TTS_ENDPOINT") or None)
    stt_model: str = field(default_factory=lambda: os.getenv("GNANI_STT_MODEL", "prisma-v3.0"))
    tts_model: str = field(default_factory=lambda: os.getenv("GNANI_TTS_MODEL", "timbre-v3.0"))
    default_language: str = field(default_factory=lambda: os.getenv("GNANI_DEFAULT_LANGUAGE", "en"))
    default_voice: str | None = field(default_factory=lambda: os.getenv("GNANI_DEFAULT_VOICE") or None)
    timeout_seconds: float = field(default_factory=lambda: float(os.getenv("GNANI_TIMEOUT_SECONDS", "30")))
    max_concurrency: int = field(default_factory=lambda: int(os.getenv("GNANI_MAX_CONCURRENCY", "1")))
    enabled: bool = field(default_factory=lambda: _env_bool("VOICE_ENABLED", True))
    stt_cost_per_minute: float | None = field(default_factory=lambda: _env_float("GNANI_STT_COST_PER_MINUTE"))
    tts_cost_per_minute: float | None = field(default_factory=lambda: _env_float("GNANI_TTS_COST_PER_MINUTE"))

    @property
    def stt_url(self) -> str:
        return self.stt_endpoint_override or f"{self.base_url}/stt/v3"

    @property
    def tts_url(self) -> str:
        return self.tts_endpoint_override or f"{self.base_url}/api/v1/tts/inference"

    @property
    def configured(self) -> bool:
        return self.enabled and bool(self.api_key)

    @property
    def stt_v3(self) -> bool:
        return self.stt_model == "prisma-v3.0"


voice_settings = VoiceSettings()


def language(lang_id: str | None) -> Language:
    return LANGUAGES.get(lang_id or "", LANGUAGES.get(voice_settings.default_language, LANGUAGES["en"]))


def voices_for(model: str, lang: Language) -> list[dict]:
    """Voices that can speak `lang` with the configured TTS model."""
    if model == "timbre-v2.5":
        return [{"id": v, "gender": None} for v in V25_VOICES.get(lang.tts_language, [])]
    return [{"id": v, "gender": "female"} for v in V3_FEMALE] + [{"id": v, "gender": "male"} for v in V3_MALE]


def default_voice(model: str, lang: Language) -> str:
    options = [v["id"] for v in voices_for(model, lang)]
    if voice_settings.default_voice in options:
        return voice_settings.default_voice  # type: ignore[return-value]
    if model == "timbre-v2.5":
        return options[0] if options else "Kaveri"
    return "Sneha"


def resolve_voice(model: str, lang: Language, requested: str | None) -> str:
    options = {v["id"] for v in voices_for(model, lang)}
    return requested if requested in options else default_voice(model, lang)


def resolve_speed(model: str, requested: float | None) -> float:
    allowed = SPEEDS.get(model, [1.0])
    if requested is None:
        return 1.0
    return min(allowed, key=lambda s: abs(s - requested))
