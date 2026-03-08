from pathlib import Path
from typing import List

import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .ranking_model import rank_resumes
from .resume_parser import parse_resume_file
from .utils import infer_candidate_name

app = FastAPI(title="AI Resume Screening System", version="1.0.0")

resume_store: List[dict] = []
BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


class RankCandidatesRequest(BaseModel):
    job_description: str = Field(..., description="Target job description")
    top_k: int = Field(default=5, ge=1, description="Number of top candidates to return")


class CandidateResult(BaseModel):
    rank: int
    candidate_id: str
    candidate_name: str
    file_name: str
    similarity_score: float


class RankCandidatesResponse(BaseModel):
    total_candidates: int
    returned_candidates: int
    results: List[CandidateResult]


@app.get("/", include_in_schema=False)
def web_ui() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/health")
def healthcheck() -> dict:
    return {"status": "ok", "message": "AI Resume Screening System is running."}


@app.post("/upload_resume")
async def upload_resume(file: UploadFile = File(...)) -> dict:
    try:
        resume_text = await parse_resume_file(file)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to parse resume: {exc}") from exc

    candidate_id = f"cand_{len(resume_store) + 1:03d}"
    candidate_name = infer_candidate_name(file.filename or candidate_id, resume_text)

    resume_store.append(
        {
            "candidate_id": candidate_id,
            "candidate_name": candidate_name,
            "file_name": file.filename or "unknown",
            "resume_text": resume_text,
        }
    )

    return {
        "message": "Resume uploaded successfully.",
        "candidate_id": candidate_id,
        "candidate_name": candidate_name,
        "file_name": file.filename,
        "total_uploaded": len(resume_store),
    }


@app.post("/rank_candidates", response_model=RankCandidatesResponse)
def rank_candidates(request: RankCandidatesRequest) -> RankCandidatesResponse:
    if not resume_store:
        raise HTTPException(status_code=400, detail="No resumes uploaded yet.")

    resumes_df = pd.DataFrame(resume_store)

    try:
        ranked_df = rank_resumes(
            job_description=request.job_description,
            resumes_df=resumes_df,
            top_k=request.top_k,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to rank candidates: {exc}") from exc

    results = [
        CandidateResult(
            rank=int(row["rank"]),
            candidate_id=row["candidate_id"],
            candidate_name=row["candidate_name"],
            file_name=row["file_name"],
            similarity_score=round(float(row["similarity_score"]), 4),
        )
        for _, row in ranked_df.iterrows()
    ]

    return RankCandidatesResponse(
        total_candidates=len(resume_store),
        returned_candidates=len(results),
        results=results,
    )
