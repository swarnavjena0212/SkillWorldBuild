"""Embedding providers.

* ``HashingEmbedder``: local, deterministic feature hashing of words and word pairs. It needs no
  network or model download and is good enough for a small curated corpus in development, but it
  captures vocabulary overlap rather than true semantics. Use a hosted model in production.
* ``VoyageEmbedder``: hosted semantic embeddings (set EMBEDDINGS_PROVIDER=voyage, VOYAGE_API_KEY
  and EMBEDDING_DIM to the model's dimension).
"""

from __future__ import annotations

import hashlib
import math
import re
from typing import Protocol

import httpx
import numpy as np

from ..config import settings

_TOKEN = re.compile(r"[a-z0-9_]+")
_STOP = {"the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "is", "are", "with", "by", "it", "as", "at", "be", "this", "that", "how", "what", "i", "my", "do", "does", "can", "you", "your"}


def stem(word: str) -> str:
    """Very light suffix stripping so 'joins'/'joining' and 'inflate'/'inflating' match."""
    for suffix in ("ing", "ed", "es", "s"):
        if word.endswith(suffix) and len(word) - len(suffix) >= 3:
            word = word[: -len(suffix)]
            break
    if word.endswith("e") and len(word) > 4:
        word = word[:-1]
    return word


def tokenize(text: str) -> list[str]:
    return [stem(t) for t in _TOKEN.findall(text.lower()) if t not in _STOP]


class Embedder(Protocol):
    name: str
    dim: int

    def embed_documents(self, texts: list[str]) -> list[list[float]]: ...
    def embed_query(self, text: str) -> list[float]: ...


class HashingEmbedder:
    name = "hashing-dev"

    def __init__(self, dim: int) -> None:
        self.dim = dim

    def _vec(self, text: str) -> list[float]:
        toks = tokenize(text)
        feats = toks + [f"{a}_{b}" for a, b in zip(toks, toks[1:])]
        v = np.zeros(self.dim, dtype=np.float32)
        for f in feats:
            h = hashlib.md5(f.encode("utf-8")).digest()
            idx = int.from_bytes(h[:4], "little") % self.dim
            sign = 1.0 if h[4] & 1 else -1.0
            v[idx] += sign
        v = np.sign(v) * np.log1p(np.abs(v))  # sublinear term frequency
        norm = float(np.linalg.norm(v))
        return (v / norm).tolist() if norm else v.tolist()

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self._vec(t) for t in texts]

    def embed_query(self, text: str) -> list[float]:
        return self._vec(text)


class VoyageEmbedder:
    name = "voyage"

    def __init__(self, api_key: str, model: str, dim: int) -> None:
        self.api_key, self.model, self.dim = api_key, model, dim

    def _call(self, texts: list[str], input_type: str) -> list[list[float]]:
        out: list[list[float]] = []
        for i in range(0, len(texts), 64):
            r = httpx.post(
                "https://api.voyageai.com/v1/embeddings",
                headers={"Authorization": f"Bearer {self.api_key}"},
                json={"input": texts[i : i + 64], "model": self.model, "input_type": input_type},
                timeout=60,
            )
            r.raise_for_status()
            out.extend(d["embedding"] for d in r.json()["data"])
        return out

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return self._call(texts, "document")

    def embed_query(self, text: str) -> list[float]:
        return self._call([text], "query")[0]


def get_embedder() -> Embedder:
    if settings.embeddings_provider == "voyage" and settings.voyage_api_key:
        return VoyageEmbedder(settings.voyage_api_key, settings.voyage_model, settings.embedding_dim)
    return HashingEmbedder(settings.embedding_dim)


def cosine(a: list[float], b: list[float]) -> float:
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(x * x for x in b))
    return sum(x * y for x, y in zip(a, b)) / (na * nb) if na and nb else 0.0
