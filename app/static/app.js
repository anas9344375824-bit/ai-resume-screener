const uploadBtn = document.getElementById("uploadBtn");
const rankBtn = document.getElementById("rankBtn");
const downloadCsvBtn = document.getElementById("downloadCsvBtn");
const filesInput = document.getElementById("resumeFiles");
const dropZone = document.getElementById("dropZone");
const dropHint = document.getElementById("dropHint");
const uploadStatus = document.getElementById("uploadStatus");
const rankStatus = document.getElementById("rankStatus");
const uploadedList = document.getElementById("uploadedList");
const jobDescriptionInput = document.getElementById("jobDescription");
const resultsBody = document.getElementById("resultsBody");
const summaryText = document.getElementById("summaryText");

const uploadedCandidates = [];
const uploadedFileMap = new Map();
const fileUrlMap = new Map();
let queuedFiles = [];
let latestResults = [];

const downloadIconSvg = `
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 3v11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M8 10l4 4 4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M5 19h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  </svg>
`;

function setStatus(el, message, type = "") {
  if (!el) return;
  el.textContent = message;
  el.classList.remove("success", "error");
  if (type) {
    el.classList.add(type);
  }
}

function setBusy(button, isBusy) {
  if (!button) return;
  button.disabled = isBusy;
  button.setAttribute("aria-busy", isBusy ? "true" : "false");
}

function updateDropHint() {
  if (queuedFiles.length === 0) {
    dropHint.textContent = "or click to browse files";
    dropZone.classList.remove("has-files");
    return;
  }

  const label = queuedFiles.length === 1 ? "1 file ready to upload" : `${queuedFiles.length} files ready to upload`;
  dropHint.textContent = label;
  dropZone.classList.add("has-files");
}

function filterAcceptedFiles(fileList) {
  const valid = [];
  const invalid = [];
  const allowedExtensions = [".pdf", ".txt"];

  Array.from(fileList).forEach((file) => {
    const lower = file.name.toLowerCase();
    const isAllowed = allowedExtensions.some((ext) => lower.endsWith(ext));
    if (isAllowed) {
      valid.push(file);
    } else {
      invalid.push(file.name);
    }
  });

  if (invalid.length > 0) {
    setStatus(uploadStatus, `Skipped unsupported files: ${invalid.join(", ")}.`, "error");
  }

  return valid;
}

function handleFileSelection(fileList) {
  const validFiles = filterAcceptedFiles(fileList);
  queuedFiles = validFiles;
  updateDropHint();

  if (validFiles.length === 0) {
    if (fileList.length > 0) {
      setStatus(uploadStatus, "Only PDF or TXT files are supported.", "error");
    }
    return;
  }

  setStatus(uploadStatus, `${validFiles.length} file(s) selected.`, "success");
}

function renderUploadedCandidates() {
  uploadedList.innerHTML = "";
  if (uploadedCandidates.length === 0) {
    return;
  }

  uploadedCandidates.forEach((candidate) => {
    const li = document.createElement("li");
    li.textContent = `${candidate.candidate_name} - ${candidate.file_name}`;
    uploadedList.appendChild(li);
  });
}

function getAvatarData(name) {
  const cleanName = (name || "?").trim();
  const parts = cleanName.split(/\s+/).filter(Boolean);
  const initials = parts.slice(0, 2).map((part) => part[0].toUpperCase()).join("") || "?";
  const colors = [
    { bg: "#dbeafe", text: "#1d4ed8" },
    { bg: "#e0f2fe", text: "#0c4a6e" },
    { bg: "#ede9fe", text: "#4338ca" },
    { bg: "#fce7f3", text: "#9d174d" },
    { bg: "#dcfce7", text: "#166534" },
  ];
  const hash = cleanName.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const color = colors[hash % colors.length];

  return { initials, color };
}

function getFileUrl(fileName) {
  if (!fileName) return null;
  if (fileUrlMap.has(fileName)) {
    return fileUrlMap.get(fileName);
  }
  const file = uploadedFileMap.get(fileName);
  if (!file) {
    return null;
  }
  const url = URL.createObjectURL(file);
  fileUrlMap.set(fileName, url);
  return url;
}

function triggerDownload(fileName) {
  const url = getFileUrl(fileName);
  if (!url) {
    setStatus(rankStatus, "Download is available after uploading the file.", "error");
    return;
  }
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function buildResultsRow(row) {
  const tr = document.createElement("tr");
  const avatar = getAvatarData(row.candidate_name);
  const score = Math.round(Number(row.similarity_score || 0) * 100);
  const fileUrl = getFileUrl(row.file_name);

  const fileLink = document.createElement("a");
  fileLink.className = "file-link";
  fileLink.textContent = row.file_name || "Resume";
  if (fileUrl) {
    fileLink.href = fileUrl;
    fileLink.setAttribute("download", row.file_name);
  } else {
    fileLink.href = "#";
    fileLink.classList.add("is-disabled");
  }

  const downloadBtn = document.createElement("button");
  downloadBtn.type = "button";
  downloadBtn.className = "icon-btn";
  downloadBtn.setAttribute("aria-label", "Download resume");
  downloadBtn.innerHTML = downloadIconSvg;
  if (!fileUrl) {
    downloadBtn.disabled = true;
  }
  downloadBtn.addEventListener("click", () => triggerDownload(row.file_name));

  tr.innerHTML = `
    <td><span class="rank-pill">${row.rank}</span></td>
    <td>
      <div class="candidate-cell">
        <div class="avatar" style="background: ${avatar.color.bg}; color: ${avatar.color.text};">${avatar.initials}</div>
        <div>
          <div class="candidate-name">${row.candidate_name}</div>
        </div>
      </div>
    </td>
    <td></td>
    <td><span class="score-pill">${score}%</span></td>
    <td></td>
  `;

  tr.children[2].appendChild(fileLink);
  tr.children[4].appendChild(downloadBtn);

  return tr;
}

function renderRankResults(data) {
  resultsBody.innerHTML = "";
  latestResults = data.results || [];

  if (!latestResults.length) {
    resultsBody.innerHTML = '<tr><td colspan="5" class="muted">No results returned.</td></tr>';
    summaryText.textContent = "No candidates matched this request.";
    return;
  }

  latestResults.forEach((row) => {
    resultsBody.appendChild(buildResultsRow(row));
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

function handleDropZoneClick(event) {
  if (event.target === filesInput) return;
  filesInput.click();
}

dropZone.addEventListener("click", handleDropZoneClick);

dropZone.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    filesInput.click();
  }
});

["dragenter", "dragover"].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.add("is-dragover");
    event.dataTransfer.dropEffect = "copy";
  });
});

["dragleave", "drop"].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.remove("is-dragover");
  });
});

dropZone.addEventListener("drop", (event) => {
  const files = event.dataTransfer.files;
  handleFileSelection(files);
});

filesInput.addEventListener("change", (event) => {
  handleFileSelection(event.target.files);
});

uploadBtn.addEventListener("click", async () => {
  if (!queuedFiles.length) {
    setStatus(uploadStatus, "Select at least one file first.", "error");
    return;
  }

  setBusy(uploadBtn, true);
  setStatus(uploadStatus, "Uploading resumes...", "");

  let uploadedCount = 0;
  try {
    for (const file of queuedFiles) {
      const result = await uploadOne(file);
      uploadedCandidates.push(result);
      uploadedFileMap.set(result.file_name, file);
      uploadedCount += 1;
    }

    renderUploadedCandidates();
    setStatus(uploadStatus, `Uploaded ${uploadedCount} resume(s) successfully.`, "success");
    queuedFiles = [];
    updateDropHint();
    filesInput.value = "";
  } catch (error) {
    setStatus(uploadStatus, error.message || "Upload failed.", "error");
  } finally {
    setBusy(uploadBtn, false);
  }
});

rankBtn.addEventListener("click", async () => {
  const jobDescription = jobDescriptionInput.value.trim();

  if (!jobDescription) {
    setStatus(rankStatus, "Job description cannot be empty.", "error");
    return;
  }

  setBusy(rankBtn, true);
  setStatus(rankStatus, "Ranking candidates...", "");

  try {
    const response = await fetch("/rank_candidates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        job_description: jobDescription,
        top_k: 5,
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
    setBusy(rankBtn, false);
  }
});

downloadCsvBtn.addEventListener("click", () => {
  if (!latestResults.length) {
    summaryText.textContent = "No ranked results to export yet.";
    return;
  }

  const header = ["Rank", "Candidate", "File Name", "Relevancy Score"];
  const rows = latestResults.map((row) => [
    row.rank,
    row.candidate_name,
    row.file_name,
    `${Math.round(Number(row.similarity_score || 0) * 100)}%`,
  ]);

  const csvContent = [header, ...rows]
    .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const blob = new Blob([csvContent], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "ranked_candidates.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
});

window.addEventListener("beforeunload", () => {
  fileUrlMap.forEach((url) => URL.revokeObjectURL(url));
});

updateDropHint();
