import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from .utils import clean_text


def rank_resumes(
    job_description: str,
    resumes_df: pd.DataFrame,
    top_k: int,
) -> pd.DataFrame:
    """Rank resumes against a job description using TF-IDF + cosine similarity."""
    if resumes_df.empty:
        raise ValueError("No resumes available for ranking.")

    if not job_description or not job_description.strip():
        raise ValueError("Job description cannot be empty.")

    required_columns = {"candidate_id", "candidate_name", "file_name", "resume_text"}
    missing_columns = required_columns - set(resumes_df.columns)
    if missing_columns:
        raise ValueError(f"Missing required resume columns: {sorted(missing_columns)}")

    cleaned_job_description = clean_text(job_description)
    cleaned_resumes = resumes_df["resume_text"].fillna("").map(clean_text).tolist()

    corpus = [cleaned_job_description] + cleaned_resumes
    vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
    tfidf_matrix = vectorizer.fit_transform(corpus)

    job_vector = tfidf_matrix[0:1]
    resume_vectors = tfidf_matrix[1:]
    similarity_scores = cosine_similarity(job_vector, resume_vectors).flatten()

    ranked = resumes_df[["candidate_id", "candidate_name", "file_name"]].copy()
    ranked["similarity_score"] = similarity_scores
    ranked = ranked.sort_values(by="similarity_score", ascending=False).reset_index(drop=True)
    ranked["rank"] = ranked.index + 1

    return ranked.head(top_k)