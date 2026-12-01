"""Hybrid retrieval: vector search + BM25 keyword search, fused with Reciprocal Rank Fusion, then reranked.

On PostgreSQL the vector step runs inside the database with pgvector's cosine distance operator.
On SQLite (development) it runs in Python over the stored vectors.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from rank_bm25 import BM25Okapi
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..models import KbChunk
from .embeddings import Embedder, cosine, get_embedder, tokenize

RRF_K = 60


@dataclass
class Hit:
    id: str
    doc_id: str
    title: str
    text: str
    meta: dict
    score: float = 0.0
    ranks: dict = field(default_factory=dict)

    def to_source(self, n: int) -> dict:
        return {
            "ref": f"S{n}",
            "id": self.id,
            "title": self.title,
            "heading": self.meta.get("heading"),
            "source": self.meta.get("source"),
            "skill": self.meta.get("skill"),
            "industry": self.meta.get("industry"),
            "content_type": self.meta.get("content_type"),
            "excerpt": self.text[:280],
        }


def rrf(rankings: list[list[str]], k: int = RRF_K) -> dict[str, float]:
    """Reciprocal Rank Fusion: sum of 1/(k + rank) across ranked lists."""
    scores: dict[str, float] = {}
    for ranking in rankings:
        for rank, cid in enumerate(ranking, start=1):
            scores[cid] = scores.get(cid, 0.0) + 1.0 / (k + rank)
    return scores


class HybridRetriever:
    def __init__(self, db: Session, embedder: Embedder | None = None) -> None:
        self.db = db
        self.embedder = embedder or get_embedder()
        self.chunks = list(db.scalars(select(KbChunk)))

    def _filtered(self, filters: dict[str, list[str]] | None) -> list[KbChunk]:
        if not filters:
            return self.chunks
        out = [c for c in self.chunks if all(not vals or (c.meta or {}).get(key) in vals for key, vals in filters.items())]
        return out or self.chunks  # never return nothing just because a filter was too narrow

    def _vector_rank(self, query: str, pool: list[KbChunk], k: int) -> list[str]:
        qv = self.embedder.embed_query(query)
        pool_ids = {c.id for c in pool}
        if settings.is_postgres:
            rows = self.db.execute(select(KbChunk.id).order_by(KbChunk.embedding.cosine_distance(qv)).limit(max(k * 4, 20))).scalars()
            return [cid for cid in rows if cid in pool_ids][:k]
        scored = sorted(pool, key=lambda c: -cosine(qv, list(c.embedding or [])))
        return [c.id for c in scored[:k]]

    @staticmethod
    def _bm25_rank(query: str, pool: list[KbChunk], k: int) -> list[str]:
        corpus = [tokenize(f"{c.title} {(c.meta or {}).get('heading', '')} {c.text}") for c in pool]
        q = tokenize(query)
        if not q or not corpus:
            return []
        scores = BM25Okapi(corpus).get_scores(q)
        order = sorted(range(len(pool)), key=lambda i: -scores[i])
        return [pool[i].id for i in order[:k] if scores[i] > 0]

    @staticmethod
    def _rerank(query: str, hits: list[Hit], boost_topics: list[str] | None) -> list[Hit]:
        """Lightweight reranker: rewards title/heading term overlap and topics the learner is working on."""
        q = set(tokenize(query))
        for h in hits:
            head = set(tokenize(f"{h.title} {h.meta.get('heading', '')}"))
            overlap = len(q & head) / max(1, len(q))
            topic_boost = 0.01 if boost_topics and h.meta.get("topic") in boost_topics else 0.0
            h.score += 0.02 * overlap + topic_boost
        return sorted(hits, key=lambda h: -h.score)

    def search(self, query: str, k: int = 4, filters: dict[str, list[str]] | None = None, boost_topics: list[str] | None = None) -> list[Hit]:
        pool = self._filtered(filters)
        if not pool:
            return []
        depth = max(k * 3, 10)
        vec = self._vector_rank(query, pool, depth)
        kw = self._bm25_rank(query, pool, depth)
        fused = rrf([vec, kw])
        by_id = {c.id: c for c in pool}
        hits = [
            Hit(id=cid, doc_id=by_id[cid].doc_id, title=by_id[cid].title, text=by_id[cid].text, meta=by_id[cid].meta or {}, score=s,
                ranks={"vector": vec.index(cid) + 1 if cid in vec else None, "bm25": kw.index(cid) + 1 if cid in kw else None})
            for cid, s in fused.items()
            if cid in by_id
        ]
        hits = self._rerank(query, hits, boost_topics)
        # One chunk per document keeps the sources diverse.
        seen: set[str] = set()
        out: list[Hit] = []
        for h in hits:
            if h.doc_id in seen:
                continue
            seen.add(h.doc_id)
            out.append(h)
            if len(out) == k:
                break
        return out
