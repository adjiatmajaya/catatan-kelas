/* ===== 1. KONFIGURASI & KUNCI STORAGE ===== */
const WORKER_CSV_URL = "https://catatan-kelas-api.majiatmajaya.workers.dev/";

const STORAGE_KEYS = {
  dataGuru: "catatanKelas_dataGuru",
  draft: "catatanKelas_draft",
  history: "catatanKelas_history",
  semester: "catatanKelas_semester",
  semesterKuliah: "catatanKelas_semesterKuliah",
};

// State aplikasi
let currentJenjang = "SD SMP SMA"; // "SD SMP SMA" atau "kuliah"
let currentMode = "normal";        // "normal" atau "jamkos" (di kuliah: ditiadakan)
let activeFilter = "semua";        // "semua" | "SD SMP SMA" | "kuliah"
let teacherList = [];              // [{ guru: "...", mapel: "..." }]
let uniqueMapelList = [];
let uniqueGuruList = [];

/* ===== 2. AMBIL ELEMEN DOM ===== */
// Switch Jenjang & Mode
const jenjangBtns = document.querySelectorAll(".pill-btn[data-jenjang]");
const tabBtns = document.querySelectorAll(".tab-btn[data-mode]");
const btnRefreshData = document.getElementById("btnRefreshData");

// Form Umum
const noteForm = document.getElementById("noteForm");
const toastEl = document.getElementById("toast");
const waPreview = document.getElementById("waPreview");
const btnCopy = document.getElementById("btnCopy");
const btnSendWa = document.getElementById("btnSendWa");
const btnSimpanDraft = document.getElementById("btnSimpanDraft");
const btnReset = document.getElementById("btnReset");

// Elemen Mode SD SMP SMA
const inputTanggal = document.getElementById("inputTanggal");
const inputSemester = document.getElementById("inputSemester");
const inputMapel = document.getElementById("inputMapel");
const inputGuru = document.getElementById("inputGuru");
const listMapel = document.getElementById("listMapel");
const listGuru = document.getElementById("listGuru");
const normalFields = document.getElementById("normalFields");
const jamkosFields = document.getElementById("jamkosFields");

const inputCatatan = document.getElementById("inputCatatan");
const checkFoto = document.getElementById("checkFoto");
const inputMateri = document.getElementById("inputMateri");
const inputTugas = document.getElementById("inputTugas");
const inputDeadline = document.getElementById("inputDeadline");
const inputDeadlineNote = document.getElementById("inputDeadlineNote");
const inputPembahasan = document.getElementById("inputPembahasan");
const inputAlasan = document.getElementById("inputAlasan");
const inputTugasTitipan = document.getElementById("inputTugasTitipan");

// Wadah header sekolah (disembunyikan otomatis saat Mode Kuliah aktif)
const schoolHeaderEls = [
  inputTanggal.closest(".form-row"),
  inputMapel.closest(".form-group"),
  inputGuru.closest(".form-group"),
];

// Elemen Mode Kuliah
const kuliahFields = document.getElementById("kuliahFields");
const kuliahNormalFields = document.getElementById("kuliahNormalFields");
const kuliahKosongFields = document.getElementById("kuliahKosongFields");

const inputTanggalKuliah = document.getElementById("inputTanggalKuliah");
const inputSemesterKuliah = document.getElementById("inputSemesterKuliah");
const inputPertemuan = document.getElementById("inputPertemuan");
const inputRuang = document.getElementById("inputRuang");
const inputMatkul = document.getElementById("inputMatkul");
const inputDosen = document.getElementById("inputDosen");

const inputCatatanKuliah = document.getElementById("inputCatatanKuliah");
const checkFotoKuliah = document.getElementById("checkFotoKuliah");
const inputMateriKuliah = document.getElementById("inputMateriKuliah");
const inputTugasKuliah = document.getElementById("inputTugasKuliah");
const inputDeadlineKuliah = document.getElementById("inputDeadlineKuliah");
const inputJamDeadline = document.getElementById("inputJamDeadline");
const inputPengumpulan = document.getElementById("inputPengumpulan");
const inputLinkPenting = document.getElementById("inputLinkPenting");

const inputKetKosong = document.getElementById("inputKetKosong");
const inputReschedule = document.getElementById("inputReschedule");
const inputTugasPengganti = document.getElementById("inputTugasPengganti");
const inputLinkModul = document.getElementById("inputLinkModul");

// Riwayat, Modal Panduan & Back to Top
const historyList = document.getElementById("historyList");
const filterBtns = document.querySelectorAll(".filter-btn");
const btnHapusSemua = document.getElementById("btnHapusSemua");
const modalPanduan = document.getElementById("modalPanduan");
const btnPanduan = document.getElementById("btnPanduan");
const btnTutupModal = document.getElementById("btnTutupModal");
const btnOkeModal = document.getElementById("btnOkeModal");
const btnTop = document.getElementById("btnTop");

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

/* ===== 4. HELPER TANGGAL, KAPITAL & FORMAT LIST ===== */
function capitalizeFirst(text) {
  const clean = (text || "").trim();
  if (!clean) return "";
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function formatTanggalIndo(dateStr, uppercase = true) {
  if (!dateStr) return "-";
  const dateObj = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(dateObj.getTime())) return "-";

  const formatted = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(dateObj);

  return uppercase ? formatted.toUpperCase() : formatted;
}

function formatNumberedLines(text, emptyFallback = "-") {
  const lines = (text || "")
    .split(/\r?\n/)
    .map((line) => capitalizeFirst(line))
    .filter(Boolean);

  if (lines.length === 0) return emptyFallback;
  return lines.map((line, i) => `${i + 1}. ${line}`).join("\n");
}

function formatBulletLines(text, emptyFallback = "-") {
  const lines = (text || "")
    .split(/\r?\n/)
    .map((line) => capitalizeFirst(line))
    .filter(Boolean);

  if (lines.length === 0) return emptyFallback;
  return lines.map((line) => `- ${line}`).join("\n");
}

function getTodayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

/* ===== 5. PARSER CSV AMAN (UNTUK DATA GURU & MAPEL) ===== */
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

  const headers = parseCSVLine(lines[0]).map((h) => h.toLowerCase());
  const idxGuru = headers.findIndex((h) => h.includes("guru") || h.includes("nama"));
  const idxMapel = headers.findIndex((h) => h.includes("mapel") || h.includes("pelajaran"));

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

/* ===== 6. CUSTOM COMBOBOX & AUTO-PAIR (SEKOLAH) ===== */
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
      li.addEventListener("mousedown", (e) => {
        e.preventDefault();
        inputEl.value = val;
        listEl.classList.add("hidden");
        inputEl.dispatchEvent(new Event("input"));
        inputEl.dispatchEvent(new Event("change"));
      });
      listEl.appendChild(li);
    });

    listEl.classList.remove("hidden");
  }

  inputEl.addEventListener("focus", () => renderOptions(inputEl.value));
  inputEl.addEventListener("input", () => renderOptions(inputEl.value));
  inputEl.addEventListener("blur", () => {
    setTimeout(() => listEl.classList.add("hidden"), 120);
  });
}

setupCombobox(inputMapel, listMapel, () => uniqueMapelList);
setupCombobox(inputGuru, listGuru, () => uniqueGuruList);

function renderComboboxes(data) {
  uniqueMapelList = [...new Set(data.map((item) => item.mapel).filter(Boolean))].sort();
  uniqueGuruList = [...new Set(data.map((item) => item.guru).filter(Boolean))].sort();
}

inputGuru.addEventListener("change", () => {
  const val = inputGuru.value.trim().toLowerCase();
  const match = teacherList.find((item) => item.guru.toLowerCase() === val);
  if (match && match.mapel && !inputMapel.value.trim()) {
    inputMapel.value = match.mapel;
    inputMapel.dispatchEvent(new Event("input"));
  }
});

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
  if (!forceRefresh) {
    const cached = localStorage.getItem(STORAGE_KEYS.dataGuru);
    if (cached) {
      try {
        teacherList = JSON.parse(cached);
        renderComboboxes(teacherList);
        return;
      } catch (e) {
        // lanjut fetch baru jika cache rusak
      }
    }
  }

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

btnRefreshData.addEventListener("click", () => loadTeacherData(true));

/* ===== 8. AMBIL NILAI FORM & RAKIT FORMAT WHATSAPP ===== */
function getFormValues() {
  return {
    jenjang: currentJenjang,
    mode: currentMode,

    // Data Sekolah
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

    // Data Kuliah
    tanggalKuliah: inputTanggalKuliah.value,
    semesterKuliah: inputSemesterKuliah.value.trim(),
    pertemuan: inputPertemuan.value.trim(),
    ruang: inputRuang.value.trim(),
    matkul: inputMatkul.value.trim(),
    dosen: inputDosen.value.trim(),
    catatanKuliah: inputCatatanKuliah.value,
    adaFotoKuliah: checkFotoKuliah.checked,
    materiKuliah: inputMateriKuliah.value,
    tugasKuliah: inputTugasKuliah.value,
    deadlineKuliah: inputDeadlineKuliah.value,
    jamDeadline: inputJamDeadline.value.trim(),
    pengumpulan: inputPengumpulan.value.trim(),
    linkPenting: inputLinkPenting.value,
    ketKosong: inputKetKosong.value.trim(),
    reschedule: inputReschedule.value.trim(),
    tugasPengganti: inputTugasPengganti.value,
    linkModul: inputLinkModul.value.trim(),
  };
}

function buildSchoolText(data) {
  const tanggalTeks = formatTanggalIndo(data.tanggal, true);
  const semesterTeks = data.semester ? `, SEMESTER ${data.semester.toUpperCase()}` : "";
  const header =
    `*${tanggalTeks}${semesterTeks}*\n` +
    `NAMA GURU: ${data.guru || "-"}\n` +
    `MATA PELAJARAN: ${data.mapel || "-"}`;

  if (data.mode === "jamkos") {
    let pesan =
      `${header}\n\n` +
      `📢 *INFO JAMKOS*\n` +
      `1. Alasan: ${capitalizeFirst(data.alasan) || "-"}\n`;

    if ((data.tugasTitipan || "").trim()) {
      pesan += `\n📌 *TUGAS TITIPAN*\n${formatNumberedLines(data.tugasTitipan)}`;
    } else {
      pesan += `\n📌 *TUGAS TITIPAN*\n1. Tidak ada tugas titipan`;
    }
    return pesan;
  }

  let catatanBlock = formatNumberedLines(data.catatan, "");
  if (data.adaFoto) {
    const nomorFoto = catatanBlock ? catatanBlock.split("\n").length + 1 : 1;
    const barisFoto = `${nomorFoto}. 📷 Lampiran foto papan tulis/catatan dikirim menyusul di bawah`;
    catatanBlock = catatanBlock ? `${catatanBlock}\n${barisFoto}` : barisFoto;
  }
  if (!catatanBlock) catatanBlock = "1. -";

  const materiBlock = formatNumberedLines(data.materi, "1. -");
  const adaTugas = (data.tugas || "").trim().length > 0;
  const tugasBlock = adaTugas ? formatNumberedLines(data.tugas) : "1. Tidak ada tugas";

  let text =
    `${header}\n\n` +
    `*CATATAN KECIL:*\n${catatanBlock}\n\n` +
    `➕ *MATERI YANG DI BAHAS:*\n${materiBlock}\n\n` +
    `📌 *ADA TUGAS?*\n${tugasBlock}\n\n`;

  if (adaTugas && (data.deadline || data.deadlineNote)) {
    const tglDeadline = data.deadline ? formatTanggalIndo(data.deadline, true) : "Menyusul";
    const catatanGuru = data.deadlineNote ? ` (${capitalizeFirst(data.deadlineNote)})` : "";
    text += `⚠️ *DEADLINE TUGAS*\n1. ${tglDeadline}${catatanGuru}\n\n`;
  }

  text += `👨‍🏫 *PEMBAHASAN DI KELAS!*\n${formatNumberedLines(data.pembahasan, "1. -")}`;
  return text;
}

function buildCollegeText(data) {
  const tanggalTeks = formatTanggalIndo(data.tanggalKuliah, false);
  const semInfo = data.semesterKuliah ? `Semester ${data.semesterKuliah}` : "";
  const pertInfo = data.pertemuan ? `Pertemuan ke-${data.pertemuan}` : "";
  const metaSemPert = [semInfo, pertInfo].filter(Boolean).join(" | ");

  const headerParts = [
    `📅 ${tanggalTeks}`,
    metaSemPert ? `🎓 ${metaSemPert}` : "",
    `📖 Mata Kuliah: ${data.matkul || "-"}`,
    `👨‍🏫 Dosen: ${data.dosen || "-"}`,
  ].filter(Boolean);

  // === SUB-MODE: KELAS DITIADAKAN & RESCHEDULE ===
  if (data.mode === "jamkos") {
    let text = `*INFO PERKULIAHAN (KELAS DITIADAKAN)* 📢\n${headerParts.join("\n")}\n\n`;
    text += `*ℹ️ Keterangan:*\n${capitalizeFirst(data.ketKosong) || "-"}\n\n`;

    if (data.reschedule) {
      text += `*🔄 Status Pengganti:*\n- *Jadwal Pengganti (Reschedule):* ${capitalizeFirst(data.reschedule)}`;
    } else {
      text += `*🔄 Status Pengganti:*\n- Tidak ada kelas pengganti / Dianggap masuk`;
    }

    if ((data.tugasPengganti || "").trim()) {
      text += `\n\n*⚠️ Tugas Pengganti (Opsional):*\n${formatBulletLines(data.tugasPengganti)}`;
    }

    if (data.linkModul) {
      text += `\n\n*🔗 Link Modul:* ${data.linkModul}`;
    }

    return text;
  }

  // === SUB-MODE: PERKULIAHAN NORMAL ===
  if (data.ruang) {
    headerParts.push(`📍 Ruang: ${data.ruang}`);
  }

  let text = `*LAPORAN PERKULIAHAN* 📚\n${headerParts.join("\n")}\n\n`;

  if ((data.catatanKuliah || "").trim()) {
    text += `*📌 Catatan Penting:*\n${formatBulletLines(data.catatanKuliah)}\n\n`;
  }

  text += `*📝 Materi yang Dibahas:*\n${formatNumberedLines(data.materiKuliah, "1. -")}`;

  if ((data.tugasKuliah || "").trim()) {
    text += `\n\n*⚠️ TUGAS:*\n${formatBulletLines(data.tugasKuliah)}`;

    if (data.deadlineKuliah || data.jamDeadline) {
      const tglDl = data.deadlineKuliah ? formatTanggalIndo(data.deadlineKuliah, false) : "Menyusul";
      const jamDl = data.jamDeadline ? ` (Pukul ${data.jamDeadline})` : "";
      text += `\n- *Deadline:* ${tglDl}${jamDl}`;
    }

    if (data.pengumpulan) {
      text += `\n- *Pengumpulan:* ${capitalizeFirst(data.pengumpulan)}`;
    }
  }

  if ((data.linkPenting || "").trim()) {
    text += `\n\n*🔗 Link Penting:*\n${formatBulletLines(data.linkPenting)}`;
  }

  if (data.adaFotoKuliah) {
    text += `\n\n*📸 Lampiran:* Foto papan tulis / contoh kodingan dikirim menyusul di bawah.`;
  }

  return text;
}

function buildWhatsAppText(data) {
  return data.jenjang === "kuliah" ? buildCollegeText(data) : buildSchoolText(data);
}

function updatePreviewAndAutosave() {
  const values = getFormValues();
  waPreview.textContent = buildWhatsAppText(values);

  localStorage.setItem(STORAGE_KEYS.draft, JSON.stringify(values));
  if (values.semester) {
    localStorage.setItem(STORAGE_KEYS.semester, values.semester);
  }
  if (values.semesterKuliah) {
    localStorage.setItem(STORAGE_KEYS.semesterKuliah, values.semesterKuliah);
  }
}

/* ===== 9. SWITCH JENJANG & SUB-MODE ===== */
function syncVisibility() {
  const isKuliah = currentJenjang === "kuliah";

  // Update tombol Jenjang
  jenjangBtns.forEach((btn) => {
    const active = btn.dataset.jenjang === currentJenjang;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", String(active));
  });

  // Update label & status tombol Sub-Mode
  tabBtns.forEach((btn) => {
    const isNormalBtn = btn.dataset.mode === "normal";
    btn.textContent = isKuliah
      ? isNormalBtn ? "Perkuliahan Normal" : "Kelas Ditiadakan"
      : isNormalBtn ? "Pelajaran Normal" : "Jamkos";

    const active = btn.dataset.mode === currentMode;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", String(active));
  });

  // Tampilkan/sembunyikan tombol sinkronisasi data guru (khusus sekolah)
  btnRefreshData.classList.toggle("hidden", isKuliah);

  // Tampilkan/sembunyikan header & field sesuai jenjang
  schoolHeaderEls.forEach((el) => {
    if (el) el.classList.toggle("hidden", isKuliah);
  });

  normalFields.classList.toggle("hidden", isKuliah || currentMode !== "normal");
  jamkosFields.classList.toggle("hidden", isKuliah || currentMode !== "jamkos");

  kuliahFields.classList.toggle("hidden", !isKuliah);
  kuliahNormalFields.classList.toggle("hidden", !isKuliah || currentMode !== "normal");
  kuliahKosongFields.classList.toggle("hidden", !isKuliah || currentMode !== "jamkos");

  updatePreviewAndAutosave();
}

function setJenjang(jenjang) {
  currentJenjang = jenjang === "kuliah" ? "kuliah" : "SD SMP SMA";
  syncVisibility();
}

function setMode(mode) {
  currentMode = mode === "jamkos" ? "jamkos" : "normal";
  syncVisibility();
}

jenjangBtns.forEach((btn) => {
  btn.addEventListener("click", () => setJenjang(btn.dataset.jenjang));
});

tabBtns.forEach((btn) => {
  btn.addEventListener("click", () => setMode(btn.dataset.mode));
});

/* ===== 10. SALIN & KIRIM KE WHATSAPP ===== */
btnCopy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(waPreview.textContent);
    showToast("Format WhatsApp berhasil disalin!");
  } catch (err) {
    showToast("Gagal menyalin teks. Coba salin manual.");
  }
});

btnSendWa.addEventListener("click", () => {
  const teks = encodeURIComponent(waPreview.textContent);
  window.open(`https://wa.me/?text=${teks}`, "_blank", "noopener");
});

/* ===== 11. RIWAYAT CATATAN (LOCALSTORAGE) ===== */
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
  currentJenjang = data.jenjang === "kuliah" ? "kuliah" : "SD SMP SMA";
  currentMode = data.mode === "jamkos" ? "jamkos" : "normal";

  // Isi field Sekolah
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

  // Isi field Kuliah
  inputTanggalKuliah.value = data.tanggalKuliah || getTodayISO();
  inputSemesterKuliah.value = data.semesterKuliah || "";
  inputPertemuan.value = data.pertemuan || "";
  inputRuang.value = data.ruang || "";
  inputMatkul.value = data.matkul || "";
  inputDosen.value = data.dosen || "";
  inputCatatanKuliah.value = data.catatanKuliah || "";
  checkFotoKuliah.checked = Boolean(data.adaFotoKuliah);
  inputMateriKuliah.value = data.materiKuliah || "";
  inputTugasKuliah.value = data.tugasKuliah || "";
  inputDeadlineKuliah.value = data.deadlineKuliah || "";
  inputJamDeadline.value = data.jamDeadline || "";
  inputPengumpulan.value = data.pengumpulan || "";
  inputLinkPenting.value = data.linkPenting || "";
  inputKetKosong.value = data.ketKosong || "";
  inputReschedule.value = data.reschedule || "";
  inputTugasPengganti.value = data.tugasPengganti || "";
  inputLinkModul.value = data.linkModul || "";

  syncVisibility();
}

function renderHistory() {
  const items = getHistory();
  const filtered =
    activeFilter === "semua"
      ? items
      : items.filter((item) => {
          // Riwayat lama (tanpa properti jenjang) otomatis dianggap SD SMP SMA
          const itemJenjang = item.jenjang === "kuliah" ? "kuliah" : "SD SMP SMA";
          return itemJenjang === activeFilter;
        });

  historyList.innerHTML = "";

  if (filtered.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Belum ada catatan tersimpan.";
    historyList.appendChild(empty);
    return;
  }

  filtered.forEach((item) => {
    const isKuliah = item.jenjang === "kuliah";
    const row = document.createElement("div");
    row.className = "history-item";

    const info = document.createElement("div");
    info.className = "history-info";

    const title = document.createElement("h3");
    const tagJenjang = isKuliah ? "[KULIAH] " : "";
    const tagMode =
      item.mode === "jamkos" ? (isKuliah ? "[DITIADAKAN] " : "[JAMKOS] ") : "";
    const namaPelajaran = isKuliah
      ? item.matkul || "Tanpa Matkul"
      : item.mapel || "Tanpa Mapel";
    title.textContent = `${tagJenjang}${tagMode}${namaPelajaran}`;

    const meta = document.createElement("p");
    meta.className = "history-meta";
    const tgl = isKuliah
      ? formatTanggalIndo(item.tanggalKuliah, true)
      : formatTanggalIndo(item.tanggal, true);
    const pengajar = isKuliah
      ? item.dosen || "Tanpa Dosen"
      : item.guru || "Tanpa Guru";
    meta.textContent = `${tgl} • ${pengajar}`;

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
  const isKuliah = data.jenjang === "kuliah";

  if (isKuliah && !data.matkul && !data.dosen) {
    showToast("Isi minimal Mata Kuliah atau Nama Dosen dulu.");
    return;
  }
  if (!isKuliah && !data.mapel && !data.guru) {
    showToast("Isi minimal Mata Pelajaran atau Nama Guru dulu.");
    return;
  }

  const items = getHistory();
  items.unshift({ ...data, id: Date.now() });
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

/* ===== 12. RESET FORM ===== */
btnReset.addEventListener("click", () => {
  const savedSem = localStorage.getItem(STORAGE_KEYS.semester) || "";
  const savedSemKuliah = localStorage.getItem(STORAGE_KEYS.semesterKuliah) || "";
  noteForm.reset();

  inputTanggal.value = getTodayISO();
  inputSemester.value = savedSem;
  inputTanggalKuliah.value = getTodayISO();
  inputSemesterKuliah.value = savedSemKuliah;

  localStorage.removeItem(STORAGE_KEYS.draft);
  updatePreviewAndAutosave();
  showToast("Form berhasil direset.");
});

/* ===== 13. MODAL PANDUAN & BACK TO TOP ===== */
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

/* ===== 14. INISIALISASI SAAT HALAMAN DIBUKA ===== */
noteForm.addEventListener("input", updatePreviewAndAutosave);
noteForm.addEventListener("change", updatePreviewAndAutosave);

const savedDraft = localStorage.getItem(STORAGE_KEYS.draft);
if (savedDraft) {
  try {
    fillFormFromData(JSON.parse(savedDraft));
  } catch (e) {
    inputTanggal.value = getTodayISO();
    inputSemester.value = localStorage.getItem(STORAGE_KEYS.semester) || "";
    inputTanggalKuliah.value = getTodayISO();
    inputSemesterKuliah.value = localStorage.getItem(STORAGE_KEYS.semesterKuliah) || "";
    syncVisibility();
  }
} else {
  inputTanggal.value = getTodayISO();
  inputSemester.value = localStorage.getItem(STORAGE_KEYS.semester) || "";
  inputTanggalKuliah.value = getTodayISO();
  inputSemesterKuliah.value = localStorage.getItem(STORAGE_KEYS.semesterKuliah) || "";
  syncVisibility();
}

renderHistory();
loadTeacherData(false);