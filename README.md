# AI Resume Screening System

A complete resume screening system using **FastAPI**, **pandas**, and **scikit-learn**.

## Features

- Upload resumes in `.pdf` or `.txt`
- Extract text from resumes
- Compare resumes against a job description
- Rank candidates using TF-IDF + cosine similarity
- Return top candidates via API
- Includes a custom web UI for upload + ranking workflow

## Project Structure

```
ai-resume-screener/
├── app/
│   ├── main.py
│   ├── resume_parser.py
│   ├── ranking_model.py
│   ├── utils.py
│   ├── requirements.txt
│   └── static/
│       ├── index.html
│       ├── styles.css
│       └── app.js
├── sample_data/
│   ├── job_description.txt
│   ├── resume_alice_johnson.txt
│   ├── resume_brian_lee.txt
│   ├── resume_carla_mendes.txt
│   └── resume_daniel_smith.txt
└── README.md
```

## Setup & Run

1. Create and activate a virtual environment.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

2. Install dependencies.

```powershell
python -m pip install -r app/requirements.txt
```

3. Start the server.

```powershell
python -m uvicorn app.main:app --reload --port 8001
```

4. Open the app and docs.

- Web UI: http://127.0.0.1:8001/
- Swagger UI: http://127.0.0.1:8001/docs
- Health check: http://127.0.0.1:8001/health

## API Endpoints

### 1) Upload Resume

- **POST** `/upload_resume`
- Form field: `file` (PDF or TXT)

Example:

```powershell
curl -X POST "http://127.0.0.1:8001/upload_resume" `
  -H "accept: application/json" `
  -H "Content-Type: multipart/form-data" `
  -F "file=@sample_data/resume_alice_johnson.txt"
```

Upload all sample resumes:

```powershell
curl -X POST "http://127.0.0.1:8001/upload_resume" -F "file=@sample_data/resume_alice_johnson.txt"
curl -X POST "http://127.0.0.1:8001/upload_resume" -F "file=@sample_data/resume_brian_lee.txt"
curl -X POST "http://127.0.0.1:8001/upload_resume" -F "file=@sample_data/resume_carla_mendes.txt"
curl -X POST "http://127.0.0.1:8001/upload_resume" -F "file=@sample_data/resume_daniel_smith.txt"
```

### 2) Rank Candidates

- **POST** `/rank_candidates`
- JSON body:

```json
{
  "job_description": "<paste job description text here>",
  "top_k": 3
}
```

PowerShell example using sample job description:

```powershell
$jd = Get-Content -Raw sample_data/job_description.txt
$body = @{ job_description = $jd; top_k = 3 } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8001/rank_candidates" -ContentType "application/json" -Body $body
```

## Notes

- Resume storage is in-memory for simplicity.
- Restarting the server clears uploaded resumes.
- Similarity scores are cosine similarity values in `[0, 1]`.
