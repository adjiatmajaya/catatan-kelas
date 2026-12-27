/* ===== 1. KONFIGURASI & KUNCI STORAGE ===== */
// Ganti URL di bawah dengan URL Cloudflare Worker milikmu (contoh: https://catatan-kelas-api.nama.workers.dev/)
const WORKER_CSV_URL = "https://catatan-kelas-api.majiatmajaya.workers.dev/";

const STORAGE_KEYS = {
  dataGuru: "catatanKelas_dataGuru",   // Cache daftar guru & mapel dari Spreadsheet
  draft: "catatanKelas_draft",         // Autosave isian form saat ini
  history: "catatanKelas_history",     // Riwayat catatan yang disimpan
  semester: "catatanKelas_semester",   // Ingat angka semester terakhir
};

// State aplikasi
let currentMode = "normal";   // "normal" atau "jamkos"
let activeFilter = "semua";   // Filter riwayat: "semua" | "normal" | "jamkos"
let teacherList = [];         // Menyimpan array objek: [{ guru: "...", mapel: "..." }]

/* ===== 2. AMBIL ELEMEN DOM ===== */
const listMapel = document.getElementById("listMapel");
const listGuru = document.getElementById("listGuru");
const inputMapel = document.getElementById("inputMapel");
const inputGuru = document.getElementById("inputGuru");
const btnRefreshData = document.getElementById("btnRefreshData");
const toastEl = document.getElementById("toast");

/* ===== 3. HELPER NOTIFIKASI TOAST ===== */
let toastTimer = null;
function showToast(pesan) {
  toastEl.textContent = pesan;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
  }, 2600);
}

/* ===== 4. PARSER CSV AMAN (MENDUKUNG TANDA KUTIP) ===== */
// Memecah teks CSV per baris dan per kolom tanpa merusak koma di dalam tanda kutip
function parseCSVLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseTeacherCSV(csvText) {
  const lines = csvText.split(/\r?\n/).filter((line) => line.trim() !== "");
  if (lines.length < 2) return [];

  // Deteksi posisi kolom dari baris header (baris pertama)
  const headers = parseCSVLine(lines[0]).map((h) => h.toLowerCase());
  const idxGuru = headers.findIndex((h) => h.includes("guru") || h.includes("nama"));
  const idxMapel = headers.findIndex((h) => h.includes("mapel") || h.includes("pelajaran"));

  // Jika header tidak ketemu, pakai fallback kolom ke-0 (guru) dan ke-1 (mapel)
  const guruCol = idxGuru !== -1 ? idxGuru : 0;
  const mapelCol = idxMapel !== -1 ? idxMapel : 1;

  const data = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCSVLine(lines[i]);
    const guru = (cols[guruCol] || "").trim();
    const mapel = (cols[mapelCol] || "").trim();
    if (guru || mapel) {
      data.push({ guru, mapel });
    }
  }
  return data;
}

/* ===== 5. CUSTOM COMBOBOX (GURU & MAPEL) ===== */
let uniqueMapelList = [];
let uniqueGuruList = [];

function setupCombobox(inputEl, listEl, getItems) {
  function renderOptions(query = "") {
    const q = query.trim().toLowerCase();
    const filtered = getItems().filter((item) => item.toLowerCase().includes(q));

    listEl.innerHTML = "";
    if (filtered.length === 0) {
      listEl.classList.add("hidden");
      return;
    }

    filtered.forEach((val) => {
      const li = document.createElement("li");
      li.className = "combo-item";
      li.textContent = val;
      // Pakai mousedown agar pilihan langsung masuk sebelum input kehilangan fokus
      li.addEventListener("mousedown", (e) => {
        e.preventDefault();
        inputEl.value = val;
        listEl.classList.add("hidden");
        inputEl.dispatchEvent(new Event("input"));
        inputEl.dispatchEvent(new Event("change")); // Picu auto-pair guru <-> mapel
      });
      listEl.appendChild(li);
    });

    listEl.classList.remove("hidden");
  }

  // Muncul saat kolom diklik/fokus atau saat mengetik
  inputEl.addEventListener("focus", () => renderOptions(inputEl.value));
  inputEl.addEventListener("input", () => renderOptions(inputEl.value));
  // Tutup saat klik di luar kolom
  inputEl.addEventListener("blur", () => {
    setTimeout(() => listEl.classList.add("hidden"), 120);
  });
}

// Aktifkan kedua custom combobox
setupCombobox(inputMapel, listMapel, () => uniqueMapelList);
setupCombobox(inputGuru, listGuru, () => uniqueGuruList);

function renderComboboxes(data) {
  uniqueMapelList = [...new Set(data.map((item) => item.mapel).filter(Boolean))].sort();
  uniqueGuruList = [...new Set(data.map((item) => item.guru).filter(Boolean))].sort();
}

/* ===== 6. AUTO-PAIR GURU <-> MAPEL ===== */
// Jika user memilih nama guru dari daftar, otomatis isi mata pelajarannya
inputGuru.addEventListener("change", () => {
  const val = inputGuru.value.trim().toLowerCase();
  const match = teacherList.find((item) => item.guru.toLowerCase() === val);
  if (match && match.mapel && !inputMapel.value.trim()) {
    inputMapel.value = match.mapel;
    inputMapel.dispatchEvent(new Event("input")); // Picu update preview WA (di Bagian 2)
  }
});

// Sebaliknya: jika mapel dipilih dan hanya ada 1 guru untuk mapel itu, isi otomatis
inputMapel.addEventListener("change", () => {
  const val = inputMapel.value.trim().toLowerCase();
  const matches = teacherList.filter((item) => item.mapel.toLowerCase() === val);
  if (matches.length === 1 && matches[0].guru && !inputGuru.value.trim()) {
    inputGuru.value = matches[0].guru;
    inputGuru.dispatchEvent(new Event("input"));
  }
});

/* ===== 7. AMBIL DATA DARI CLOUDFLARE WORKER + CACHE ===== */
async function loadTeacherData(forceRefresh = false) {
  // Cek cache localStorage dulu biar hemat kuota & cepat dibuka
  if (!forceRefresh) {
    const cached = localStorage.getItem(STORAGE_KEYS.dataGuru);
    if (cached) {
      try {
        teacherList = JSON.parse(cached);
        renderComboboxes(teacherList);
        return;
      } catch (e) {
        // Kalau cache rusak, lanjut fetch baru
      }
    }
  }

  // Jangan fetch kalau URL Worker belum diganti
  if (!WORKER_CSV_URL || WORKER_CSV_URL.includes("TEMPEL_URL_WORKER")) {
    if (forceRefresh) showToast("URL Cloudflare Worker belum diisi di script.js.");
    return;
  }

  btnRefreshData.disabled = true;
  btnRefreshData.textContent = "Memuat...";

  try {
    const res = await fetch(WORKER_CSV_URL);
    if (!res.ok) throw new Error("Gagal mengambil data");

    const csvText = await res.text();
    const parsed = parseTeacherCSV(csvText);

    if (parsed.length > 0) {
      teacherList = parsed;
      localStorage.setItem(STORAGE_KEYS.dataGuru, JSON.stringify(parsed));
      renderComboboxes(teacherList);
      if (forceRefresh) showToast(`Berhasil memuat ${parsed.length} data guru & mapel.`);
    } else {
      showToast("Data CSV kosong atau format kolom tidak sesuai.");
    }
  } catch (err) {
    showToast("Gagal terhubung ke Cloudflare Worker.");
  } finally {
    btnRefreshData.disabled = false;
    btnRefreshData.textContent = "Perbarui Data";
  }
}

// Tombol Perbarui Data di pojok kanan atas form
btnRefreshData.addEventListener("click", () => loadTeacherData(true));
/* ===== 8. ELEMEN FORM, PREVIEW, RIWAYAT & MODAL ===== */
const noteForm = document.getElementById("noteForm");
const inputTanggal = document.getElementById("inputTanggal");
const inputSemester = document.getElementById("inputSemester");
const inputCatatan = document.getElementById("inputCatatan");
const checkFoto = document.getElementById("checkFoto");
const inputMateri = document.getElementById("inputMateri");
const inputTugas = document.getElementById("inputTugas");
const inputDeadline = document.getElementById("inputDeadline");
const inputDeadlineNote = document.getElementById("inputDeadlineNote");
const inputPembahasan = document.getElementById("inputPembahasan");
const inputAlasan = document.getElementById("inputAlasan");
const inputTugasTitipan = document.getElementById("inputTugasTitipan");

const normalFields = document.getElementById("normalFields");
const jamkosFields = document.getElementById("jamkosFields");
const tabBtns = document.querySelectorAll(".tab-btn");

const waPreview = document.getElementById("waPreview");
const btnCopy = document.getElementById("btnCopy");
const btnSendWa = document.getElementById("btnSendWa");
const btnSimpanDraft = document.getElementById("btnSimpanDraft");
const btnReset = document.getElementById("btnReset");

const historyList = document.getElementById("historyList");
const filterBtns = document.querySelectorAll(".filter-btn");
const btnHapusSemua = document.getElementById("btnHapusSemua");

const modalPanduan = document.getElementById("modalPanduan");
const btnPanduan = document.getElementById("btnPanduan");
const btnTutupModal = document.getElementById("btnTutupModal");
const btnOkeModal = document.getElementById("btnOkeModal");
const btnTop = document.getElementById("btnTop");

/* ===== 9. HELPER FORMAT TANGGAL & DAFTAR BERNOMOR ===== */
// Mengubah format YYYY-MM-DD menjadi "HARI, TANGGAL BULAN TAHUN" (huruf kapital)
function formatTanggalIndo(dateStr) {
  // Mengubah huruf pertama saja menjadi kapital (sisanya tetap sesuai ketikan)
function capitalizeFirst(text) {
  const clean = text.trim();
  if (!clean) return "";
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}
  if (!dateStr) return "-";
  const dateObj = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(dateObj.getTime())) return "-";

  const formatted = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(dateObj);

  return formatted.toUpperCase();
}

function capitalizeFirst(text) {
  const clean = text.trim();
  if (!clean) return "";
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function formatNumberedLines(text, emptyFallback = "-") {
  const lines = text
    .split(/\r?\n/)
    .map((line) => capitalizeFirst(line))
    .filter(Boolean);

  if (lines.length === 0) return emptyFallback;
  return lines.map((line, i) => `${i + 1}. ${line}`).join("\n");
}

// Ambil tanggal hari ini dalam format YYYY-MM-DD untuk default input date
function getTodayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

/* ===== 10. RAKIT FORMAT WHATSAPP LIVE ===== */
function getFormValues() {
  return {
    mode: currentMode,
    tanggal: inputTanggal.value,
    semester: inputSemester.value.trim(),
    mapel: inputMapel.value.trim(),
    guru: inputGuru.value.trim(),
    catatan: inputCatatan.value,
    adaFoto: checkFoto.checked,
    materi: inputMateri.value,
    tugas: inputTugas.value,
    deadline: inputDeadline.value,
    deadlineNote: inputDeadlineNote.value.trim(),
    pembahasan: inputPembahasan.value,
    alasan: inputAlasan.value.trim(),
    tugasTitipan: inputTugasTitipan.value,
  };
}

function buildWhatsAppText(data) {
  const tanggalTeks = formatTanggalIndo(data.tanggal);
  const semesterTeks = data.semester ? `, SEMESTER ${data.semester.toUpperCase()}` : "";
  const header =
    `*${tanggalTeks}${semesterTeks}*\n` +
    `NAMA GURU: ${data.guru || "-"}\n` +
    `MATA PELAJARAN: ${data.mapel || "-"}`;

  // === FORMAT MODE JAMKOS ===
  if (data.mode === "jamkos") {
    let pesan = `${header}\n\n` +
      `📢 *INFO JAMKOS*\n` +
      `1. Alasan: ${data.alasan || "-"}\n`;

    if (data.tugasTitipan.trim()) {
      pesan += `\n📌 *TUGAS TITIPAN*\n${formatNumberedLines(data.tugasTitipan)}`;
    } else {
      pesan += `\n📌 *TUGAS TITIPAN*\n1. Tidak ada tugas titipan`;
    }
    return pesan;
  }

  // === FORMAT MODE PELAJARAN NORMAL ===
  let catatanBlock = formatNumberedLines(data.catatan, "");
  if (data.adaFoto) {
    const nomorFoto = catatanBlock ? catatanBlock.split("\n").length + 1 : 1;
    const barisFoto = `${nomorFoto}. 📷 Lampiran foto papan tulis/catatan dikirim menyusul di bawah`;
    catatanBlock = catatanBlock ? `${catatanBlock}\n${barisFoto}` : barisFoto;
  }
  if (!catatanBlock) catatanBlock = "1. -";

  const materiBlock = formatNumberedLines(data.materi, "1. -");
  const adaTugas = data.tugas.trim().length > 0;
  const tugasBlock = adaTugas ? formatNumberedLines(data.tugas) : "1. Tidak ada tugas";

  let text =
    `${header}\n\n` +
    `*CATATAN KECIL:*\n${catatanBlock}\n\n` +
    `➕ *MATERI YANG DI BAHAS:*\n${materiBlock}\n\n` +
    `📌 *ADA TUGAS?*\n${tugasBlock}\n\n`;

  // Deadline hanya ditampilkan kalau ada tugas yang diisi
  if (adaTugas && (data.deadline || data.deadlineNote)) {
    const tglDeadline = data.deadline ? formatTanggalIndo(data.deadline) : "Menyusul";
    const catatanGuru = data.deadlineNote ? ` (${data.deadlineNote})` : "";
    text += `⚠️ *DEADLINE TUGAS*\n1. ${tglDeadline}${catatanGuru}\n\n`;
  }

  text += `👨‍🏫 *PEMBAHASAN DI KELAS!*\n${formatNumberedLines(data.pembahasan, "1. -")}`;
  return text;
}

function updatePreviewAndAutosave() {
  const values = getFormValues();
  waPreview.textContent = buildWhatsAppText(values);

  // Autosave draft & ingat semester terakhir agar tidak ketik ulang
  localStorage.setItem(STORAGE_KEYS.draft, JSON.stringify(values));
  if (values.semester) {
    localStorage.setItem(STORAGE_KEYS.semester, values.semester);
  }
}

/* ===== 11. TAB MODE NORMAL VS JAMKOS ===== */
function setMode(mode) {
  currentMode = mode;

  tabBtns.forEach((btn) => {
    const isActive = btn.dataset.mode === mode;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-selected", String(isActive));
  });

  normalFields.classList.toggle("hidden", mode !== "normal");
  jamkosFields.classList.toggle("hidden", mode !== "jamkos");
  updatePreviewAndAutosave();
}

tabBtns.forEach((btn) => {
  btn.addEventListener("click", () => setMode(btn.dataset.mode));
});

/* ===== 12. SALIN & KIRIM KE WHATSAPP ===== */
btnCopy.addEventListener("click", async () => {
  const teks = waPreview.textContent;
  try {
    await navigator.clipboard.writeText(teks);
    showToast("Format WhatsApp berhasil disalin!");
  } catch (err) {
    showToast("Gagal menyalin teks. Coba salin manual.");
  }
});

btnSendWa.addEventListener("click", () => {
  const teks = encodeURIComponent(waPreview.textContent);
  window.open(`https://wa.me/?text=${teks}`, "_blank", "noopener");
});

/* ===== 13. RIWAYAT CATATAN (LOCALSTORAGE) ===== */
function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.history)) || [];
  } catch (e) {
    return [];
  }
}

function saveHistory(items) {
  localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(items));
}

function fillFormFromData(data) {
  setMode(data.mode || "normal");
  inputTanggal.value = data.tanggal || getTodayISO();
  inputSemester.value = data.semester || "";
  inputMapel.value = data.mapel || "";
  inputGuru.value = data.guru || "";
  inputCatatan.value = data.catatan || "";
  checkFoto.checked = Boolean(data.adaFoto);
  inputMateri.value = data.materi || "";
  inputTugas.value = data.tugas || "";
  inputDeadline.value = data.deadline || "";
  inputDeadlineNote.value = data.deadlineNote || "";
  inputPembahasan.value = data.pembahasan || "";
  inputAlasan.value = data.alasan || "";
  inputTugasTitipan.value = data.tugasTitipan || "";
  updatePreviewAndAutosave();
}

function renderHistory() {
  const items = getHistory();
  const filtered =
    activeFilter === "semua" ? items : items.filter((item) => item.mode === activeFilter);

  historyList.innerHTML = "";

  if (filtered.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Belum ada catatan tersimpan.";
    historyList.appendChild(empty);
    return;
  }

  filtered.forEach((item) => {
    const row = document.createElement("div");
    row.className = "history-item";

    const info = document.createElement("div");
    info.className = "history-info";

    const title = document.createElement("h3");
    const labelMode = item.mode === "jamkos" ? "[JAMKOS] " : "";
    title.textContent = `${labelMode}${item.mapel || "Tanpa Mapel"}`;

    const meta = document.createElement("p");
    meta.className = "history-meta";
    meta.textContent = `${formatTanggalIndo(item.tanggal)} • ${item.guru || "Tanpa Guru"}`;

    info.append(title, meta);

    const actions = document.createElement("div");
    actions.className = "history-actions";

    const btnLoad = document.createElement("button");
    btnLoad.type = "button";
    btnLoad.className = "btn-mini";
    btnLoad.textContent = "Muat";
    btnLoad.addEventListener("click", () => {
      fillFormFromData(item);
      window.scrollTo({ top: 0, behavior: "smooth" });
      showToast("Catatan dimuat ke form.");
    });

    const btnDel = document.createElement("button");
    btnDel.type = "button";
    btnDel.className = "btn-danger-outline";
    btnDel.textContent = "Hapus";
    btnDel.addEventListener("click", () => {
      const updated = getHistory().filter((h) => h.id !== item.id);
      saveHistory(updated);
      renderHistory();
      showToast("Catatan dihapus dari riwayat.");
    });

    actions.append(btnLoad, btnDel);
    row.append(info, actions);
    historyList.appendChild(row);
  });
}

btnSimpanDraft.addEventListener("click", () => {
  const data = getFormValues();
  if (!data.mapel && !data.guru) {
    showToast("Isi minimal Mata Pelajaran atau Nama Guru dulu.");
    return;
  }

  const items = getHistory();
  items.unshift({ ...data, id: Date.now() }); // Simpan paling baru di urutan teratas
  saveHistory(items);
  renderHistory();
  showToast("Catatan disimpan ke riwayat.");
});

btnHapusSemua.addEventListener("click", () => {
  if (getHistory().length === 0) return;
  localStorage.removeItem(STORAGE_KEYS.history);
  renderHistory();
  showToast("Semua riwayat berhasil dihapus.");
});

filterBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    activeFilter = btn.dataset.filter;
    filterBtns.forEach((b) => b.classList.toggle("active", b === btn));
    renderHistory();
  });
});

/* ===== 14. RESET FORM ===== */
btnReset.addEventListener("click", () => {
  const savedSemester = localStorage.getItem(STORAGE_KEYS.semester) || "";
  noteForm.reset();
  inputTanggal.value = getTodayISO();
  inputSemester.value = savedSemester;
  localStorage.removeItem(STORAGE_KEYS.draft);
  updatePreviewAndAutosave();
  showToast("Form berhasil direset.");
});

/* ===== 15. MODAL PANDUAN & BACK TO TOP ===== */
function toggleModal(show) {
  modalPanduan.classList.toggle("hidden", !show);
}

btnPanduan.addEventListener("click", () => toggleModal(true));
btnTutupModal.addEventListener("click", () => toggleModal(false));
btnOkeModal.addEventListener("click", () => toggleModal(false));
modalPanduan.addEventListener("click", (e) => {
  if (e.target === modalPanduan) toggleModal(false);
});

btnTop.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

/* ===== 16. INISIALISASI SAAT HALAMAN DIBUKA ===== */
noteForm.addEventListener("input", updatePreviewAndAutosave);
noteForm.addEventListener("change", updatePreviewAndAutosave);

// Pulihkan draft terakhir kalau ada, kalau tidak isi tanggal hari ini & semester terakhir
const savedDraft = localStorage.getItem(STORAGE_KEYS.draft);
if (savedDraft) {
  try {
    fillFormFromData(JSON.parse(savedDraft));
  } catch (e) {
    inputTanggal.value = getTodayISO();
    inputSemester.value = localStorage.getItem(STORAGE_KEYS.semester) || "";
    updatePreviewAndAutosave();
  }
} else {
  inputTanggal.value = getTodayISO();
  inputSemester.value = localStorage.getItem(STORAGE_KEYS.semester) || "";
  updatePreviewAndAutosave();
}

renderHistory();
loadTeacherData(false); // Ambil data guru & mapel dari cache / Cloudflare Worker