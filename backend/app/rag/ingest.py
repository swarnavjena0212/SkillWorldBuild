"""Knowledge ingestion: Markdown documents -> parse front matter -> chunk -> embed -> store.

Run manually with ``python -m app.rag.ingest``; the API also ingests on startup whenever the
documents on disk differ from what is stored.
"""

from __future__ import annotations

import hashlib
import logging
from dataclasses import dataclass
from pathlib import Path

from langchain_text_splitters import MarkdownHeaderTextSplitter, RecursiveCharacterTextSplitter
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..config import settings
from ..db import SessionLocal, init_db
from ..models import KbChunk
from .embeddings import get_embedder

log = logging.getLogger("skillsprint.rag")
REQUIRED_META = ("title", "skill", "topic", "industry", "difficulty", "content_type", "source")


@dataclass
class ParsedDoc:
    doc_id: str
    meta: dict
    body: str
    digest: str


def parse_document(path: Path) -> ParsedDoc:
    raw = path.read_text(encoding="utf-8")
    meta: dict = {}
    body = raw
    if raw.startswith("---"):
        _, header, body = raw.split("---", 2)
        for line in header.strip().splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                meta[k.strip()] = v.strip()
    missing = [k for k in REQUIRED_META if k not in meta]
    if missing:
        raise ValueError(f"{path.name}: missing metadata {missing}")
    return ParsedDoc(doc_id=path.stem, meta=meta, body=body.strip(), digest=hashlib.sha256(raw.encode()).hexdigest()[:16])


def chunk_document(doc: ParsedDoc, chunk_size: int = 700, overlap: int = 100) -> list[dict]:
    """Split on Markdown headings first, then by size. Each chunk keeps its heading trail."""
    by_header = MarkdownHeaderTextSplitter(headers_to_split_on=[("#", "h1"), ("##", "h2")]).split_text(doc.body)
    sizer = RecursiveCharacterTextSplitter(chunk_size=chunk_size, chunk_overlap=overlap)
    chunks: list[dict] = []
    for section in by_header:
        heading = " > ".join(v for k, v in section.metadata.items() if k in ("h1", "h2"))
        for piece in sizer.split_text(section.page_content):
            chunks.append({"heading": heading, "text": piece})
    return chunks


def load_corpus(knowledge_dir: Path | None = None) -> list[ParsedDoc]:
    folder = knowledge_dir or settings.knowledge_dir
    return [parse_document(p) for p in sorted(folder.glob("*.md"))]


def corpus_digest(docs: list[ParsedDoc]) -> str:
    return hashlib.sha256("".join(d.digest for d in docs).encode()).hexdigest()[:16] + f"-{settings.embeddings_provider}-{settings.embedding_dim}"


def ingest(db: Session, knowledge_dir: Path | None = None, force: bool = False) -> int:
    docs = load_corpus(knowledge_dir)
    digest = corpus_digest(docs)
    existing = db.scalars(select(KbChunk).limit(1)).first()
    if existing and not force and (existing.meta or {}).get("corpus") == digest:
        return 0
    embedder = get_embedder()
    db.execute(delete(KbChunk))
    rows: list[KbChunk] = []
    texts: list[str] = []
    for doc in docs:
        for i, ch in enumerate(chunk_document(doc)):
            meta = {k: doc.meta[k] for k in REQUIRED_META} | {"heading": ch["heading"], "doc_digest": doc.digest, "corpus": digest, "embedder": embedder.name}
            rows.append(KbChunk(id=f"{doc.doc_id}-{i}", doc_id=doc.doc_id, title=doc.meta["title"], text=ch["text"], meta=meta))
            # Embed title + heading + text so short chunks still carry their topic.
            texts.append(f"{doc.meta['title']}. {ch['heading']}. {ch['text']}")
    for row, vec in zip(rows, embedder.embed_documents(texts)):
        row.embedding = vec
    db.add_all(rows)
    db.commit()
    log.info("Ingested %d chunks from %d documents (%s embeddings)", len(rows), len(docs), embedder.name)
    return len(rows)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    init_db()
    with SessionLocal() as session:
        print(f"Stored {ingest(session, force=True)} chunks")
