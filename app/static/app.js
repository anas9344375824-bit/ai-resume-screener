const uploadBtn = document.getElementById("uploadBtn");
const rankBtn = document.getElementById("rankBtn");
const fillSampleBtn = document.getElementById("fillSampleBtn");
const filesInput = document.getElementById("resumeFiles");
const uploadStatus = document.getElementById("uploadStatus");
const rankStatus = document.getElementById("rankStatus");
const uploadedList = document.getElementById("uploadedList");
const jobDescriptionInput = document.getElementById("jobDescription");
const topKInput = document.getElementById("topK");
const resultsBody = document.getElementById("resultsBody");
const summaryText = document.getElementById("summaryText");

const uploadedCandidates = [];

function setStatus(el, message, type = "") {
  el.textContent = message;
  el.classList.remove("success", "error");
  if (type) {
    el.classList.add(type);
  }
}

function renderUploadedCandidates() {
  uploadedList.innerHTML = "";
  if (uploadedCandidates.length === 0) {
    return;
  }

  uploadedCandidates.forEach((candidate) => {
    const li = document.createElement("li");
    li.textContent = `${candidate.candidate_name} (${candidate.candidate_id}) - ${candidate.file_name}`;
    uploadedList.appendChild(li);
  });
}

function renderRankResults(data) {
  resultsBody.innerHTML = "";
  if (!data.results || data.results.length === 0) {
    resultsBody.innerHTML = '<tr><td colspan="5" class="empty-state">No results returned.</td></tr>';
    summaryText.textContent = "No candidates matched this request.";
    return;
  }

  data.results.forEach((row) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${row.rank}</td>
      <td>${row.candidate_name}</td>
      <td>${row.candidate_id}</td>
      <td>${row.file_name}</td>
      <td>${Number(row.similarity_score).toFixed(4)}</td>
    `;
    resultsBody.appendChild(tr);
  });

  summaryText.textContent = `Showing ${data.returned_candidates} of ${data.total_candidates} uploaded candidates.`;
}

async function uploadOne(file) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/upload_resume", {
    method: "POST",
    body: formData,
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.detail || "Upload failed.");
  }
  return data;
}

uploadBtn.addEventListener("click", async () => {
  const files = filesInput.files;
  if (!files || files.length === 0) {
    setStatus(uploadStatus, "Select at least one file first.", "error");
    return;
  }

  uploadBtn.disabled = true;
  setStatus(uploadStatus, "Uploading resumes...", "");

  let uploadedCount = 0;
  try {
    for (const file of files) {
      const result = await uploadOne(file);
      uploadedCandidates.push(result);
      uploadedCount += 1;
    }

    renderUploadedCandidates();
    setStatus(uploadStatus, `Uploaded ${uploadedCount} resume(s) successfully.`, "success");
    filesInput.value = "";
  } catch (error) {
    setStatus(uploadStatus, error.message || "Upload failed.", "error");
  } finally {
    uploadBtn.disabled = false;
  }
});

rankBtn.addEventListener("click", async () => {
  const jobDescription = jobDescriptionInput.value.trim();
  const topK = Number(topKInput.value || 3);

  if (!jobDescription) {
    setStatus(rankStatus, "Job description cannot be empty.", "error");
    return;
  }

  rankBtn.disabled = true;
  setStatus(rankStatus, "Ranking candidates...", "");

  try {
    const response = await fetch("/rank_candidates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        job_description: jobDescription,
        top_k: topK > 0 ? topK : 3,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || "Ranking failed.");
    }

    renderRankResults(data);
    setStatus(rankStatus, "Ranking completed.", "success");
  } catch (error) {
    setStatus(rankStatus, error.message || "Ranking failed.", "error");
  } finally {
    rankBtn.disabled = false;
  }
});

fillSampleBtn.addEventListener("click", () => {
  jobDescriptionInput.value = [
    "Job Title: Machine Learning Engineer (Resume Screening)",
    "",
    "Requirements:",
    "- Strong Python programming skills",
    "- Hands-on experience with pandas and scikit-learn",
    "- Experience using TF-IDF and cosine similarity for text matching",
    "- Ability to build REST APIs with FastAPI",
    "",
    "Responsibilities:",
    "- Parse resume documents and extract text",
    "- Compare resumes to job descriptions",
    "- Rank candidates based on similarity score",
  ].join("\\n");
});
