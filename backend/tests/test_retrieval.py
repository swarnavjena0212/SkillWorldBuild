from app.db import SessionLocal
from app.rag.ingest import chunk_document, load_corpus
from app.rag.retriever import HybridRetriever, rrf


def test_rrf_prefers_items_ranked_well_in_both_lists():
    scores = rrf([["a", "b", "c"], ["b", "a", "d"]])
    assert scores["a"] == scores["b"]
    assert scores["a"] > scores["c"] and scores["a"] > scores["d"]


def test_documents_have_required_metadata_and_chunk():
    docs = load_corpus()
    assert len(docs) >= 12
    for d in docs:
        assert d.meta["source"] and d.meta["content_type"]
        chunks = chunk_document(d)
        assert chunks and all(len(c["text"]) <= 700 for c in chunks)


def test_hybrid_search_finds_join_mistakes(client_factory):
    with SessionLocal() as db:
        retriever = HybridRetriever(db)
        q = "why do my joins duplicate rows and inflate totals"
        hits = retriever.search(q, k=3)
        assert "concept-joins" in [h.doc_id for h in hits[:2]]
        assert all(h.ranks["vector"] or h.ranks["bm25"] for h in hits)
        # The learning/performance route restricts to concept guides, where the joins guide wins outright.
        assert retriever.search(q, k=3, filters={"content_type": ["concept"]})[0].doc_id == "concept-joins"


def test_routed_search_respects_content_type_filter(client_factory):
    with SessionLocal() as db:
        hits = HybridRetriever(db).search("where is SQL used in e-commerce companies", k=3, filters={"content_type": ["industry", "career"]})
        assert hits and all(h.meta["content_type"] in ("industry", "career") for h in hits)
        assert hits[0].doc_id == "sql-in-ecommerce"
