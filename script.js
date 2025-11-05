// =======================================================
// A. KONFIGURASI FIREBASE ANDA
// GANTI DENGAN NILAI ASLI PROYEK ANDA!
// =======================================================
const firebaseConfig = {
    // API Key Anda
    apiKey: "AIzaSyD7ejeCnOD0Yn7bq7zu_VMfJjo3GFuzoqk",
    // Domain Autentikasi Proyek Anda
    authDomain: "sipmas-da12b.firebaseapp.com",
    // ID Proyek Anda
    projectId: "sipmas-da12b",
    // Storage Bucket Proyek Anda
    storageBucket: "sipmas-da12b.appspot.com",
    // Messaging Sender ID Proyek Anda
    messagingSenderId: "123456789012",
    // App ID Aplikasi Web Anda
    appId: "1:123456789012:web:abcdef1234567890"
};

// Inisialisasi Firebase App
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}
// Inisialisasi Layanan
const auth = firebase.auth();
const db = firebase.firestore();


// --- Element DOM (Umum) ---
const authView = document.getElementById('auth-view');
const masyarakatDash = document.getElementById('masyarakat-dashboard');
const adminDash = document.getElementById('admin-dashboard');
const logoutBtn = document.getElementById('logout-btn');
const userInfo = document.getElementById('user-info');
const notifikasiPesan = document.getElementById('notifikasi');

// --- Element DOM (Admin/Kades) ---
const adminOnlyPenduduk = document.getElementById('admin-only-penduduk');
const adminOnlyPengumuman = document.getElementById('admin-only-pengumuman');
const adminPermohonanListBody = document.querySelector('#admin-permohonan-list tbody');

// --- Element DOM (Penduduk CRUD) ---
const formPenduduk = document.getElementById('form-penduduk');
const pendudukIdInput = document.getElementById('penduduk-id');
const pendudukListBody = document.querySelector('#penduduk-list tbody');
const btnSubmitPenduduk = document.getElementById('btn-submit-penduduk');
const btnCancelEdit = document.getElementById('btn-cancel-edit');

// --- Element DOM (Pengumuman CRUD) ---
const formPengumuman = document.getElementById('form-pengumuman');
const pengumumanIdInput = document.getElementById('pengumuman-id');
const adminPengumumanListBody = document.querySelector('#admin-pengumuman-list tbody');
const masyarakatPengumumanDiv = document.getElementById('masyarakat-pengumuman-list');
const btnSubmitPengumuman = document.getElementById('btn-submit-pengumuman');
const btnCancelPengumuman = document.getElementById('btn-cancel-pengumuman');

// --- Element DOM Modal Kustom ---
const customModal = document.getElementById('custom-modal');
const modalAlasan = document.getElementById('modal-alasan');
const modalSubmitBtn = document.getElementById('modal-submit-btn');
const modalCancelBtn = document.getElementById('modal-cancel-btn');
const modalCloseBtn = document.querySelector('#custom-modal .close-btn');


// --- Peran Pengguna ---
const USER_ROLES = {
    ADMIN: 'Admin',
    KADES: 'KepalaDesa',
    MASYARAKAT: 'Masyarakat'
};
let userRole = null;
let currentUserId = null;

// =======================================================
// B. OTENTIKASI & DASHBOARD LOGIC
// =======================================================
auth.onAuthStateChanged(async (user) => {
    if (user) {
        currentUserId = user.uid;
        const userDoc = await db.collection('users_data').doc(user.uid).get();
        // Default role jika dokumen user_data belum ada (atau baru mendaftar)
        if (!userDoc.exists) {
            await db.collection('users_data').doc(user.uid).set({
                email: user.email,
                role: USER_ROLES.MASYARAKAT,
                created_at: firebase.firestore.FieldValue.serverTimestamp()
            });
            userRole = USER_ROLES.MASYARAKAT;
        } else {
            userRole = userDoc.data().role;
        }

        tampilkanDashboard(userRole);
        // [FIXED] Menggunakan backtick (`) untuk template literal
        userInfo.textContent = `Login sebagai: ${user.email} (${userRole})`;

        // PENTING: Panggil fungsi load data CRUD Admin/Kades setelah peran dipastikan
        if (userRole === USER_ROLES.ADMIN) {
            loadPendudukAdmin();
            loadPengumumanAdmin();
        } else if (userRole === USER_ROLES.KADES) {
            loadPendudukAdmin();
        }

    } else {
        currentUserId = null;
        userRole = null;
        tampilkanDashboard(null);
        userInfo.textContent = "Silakan Login atau Daftar";
    }
});

function tampilkanDashboard(role) {
    authView.classList.add('hidden');
    masyarakatDash.classList.add('hidden');
    adminDash.classList.add('hidden');
    logoutBtn.classList.add('hidden');

    // Sembunyikan semua modul Admin secara default
    if (adminOnlyPenduduk) adminOnlyPenduduk.classList.add('hidden');
    if (adminOnlyPengumuman) adminOnlyPengumuman.classList.add('hidden');

    if (role === USER_ROLES.MASYARAKAT) {
        masyarakatDash.classList.remove('hidden');
        logoutBtn.classList.remove('hidden');
        loadPermohonanMasyarakat();
        loadPengumumanMasyarakat(); // Muat Pengumuman Masyarakat
    } else if (role === USER_ROLES.ADMIN || role === USER_ROLES.KADES) {
        adminDash.classList.remove('hidden');
        logoutBtn.classList.remove('hidden');
        loadPermohonanAdminKades();

        // Logika Pemisahan Tampilan CRUD:
        if (role === USER_ROLES.ADMIN) {
            // ADMIN: CRUD lengkap + Verifikasi
            if (adminOnlyPenduduk) adminOnlyPenduduk.classList.remove('hidden');
            if (adminOnlyPengumuman) adminOnlyPengumuman.classList.remove('hidden');
        }
        // Kades hanya bisa melihat permohonan.

    } else {
        authView.classList.remove('hidden');
    }
}

// --- Handler Umum (Login, Daftar, Logout, Notifikasi) ---
document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;

    try {
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        await db.collection('users_data').doc(userCredential.user.uid).set({
            email: email,
            role: USER_ROLES.MASYARAKAT,
            created_at: firebase.firestore.FieldValue.serverTimestamp()
        });
        tampilkanNotifikasi("Pendaftaran berhasil! Silakan Login.", 'sukses');
    } catch (error) {
        tampilkanNotifikasi("Pendaftaran gagal: " + error.message, 'gagal');
    }
});

document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    try {
        await auth.signInWithEmailAndPassword(email, password);
    } catch (error) {
        if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
            tampilkanNotifikasi("Nama pengguna atau Kata sandi salah", 'gagal');
        } else {
            tampilkanNotifikasi("Login gagal: " + error.message, 'gagal');
        }
    }
});

logoutBtn.addEventListener('click', () => auth.signOut());

// Toggling Register/Login Form (untuk tampilan yang rapi)
document.getElementById('show-register').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('login-form').classList.add('hidden');
    document.getElementById('register-form').classList.remove('hidden');
});
document.getElementById('show-login').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('register-form').classList.add('hidden');
    document.getElementById('login-form').classList.remove('hidden');
});

// Fungsi Notifikasi
function tampilkanNotifikasi(pesan, jenis) {
    notifikasiPesan.textContent = pesan;
    notifikasiPesan.classList.remove('hidden');
    // Warna diatur agar CSS keren dapat mendeteksi dan menerapkan style Glassmorphism
    notifikasiPesan.style.backgroundColor = (jenis === 'sukses') ? '#d4edda' : '#f8d7da';
    notifikasiPesan.style.color = (jenis === 'sukses') ? '#155724' : '#721c24';
    setTimeout(() => {
        notifikasiPesan.classList.add('hidden');
    }, 5000);
}

// =======================================================
// C. FITUR MASYARAKAT (SIA-11 & SIA-10)
// =======================================================

// FUNGSI BARU: Untuk menampilkan data secara instan (Optimistic)
function displayTemporaryPermohonan(p, tempId) {
    const listBody = document.querySelector('#permohonan-list tbody');
    const row = listBody.insertRow(0); // Sisipkan di paling atas
    row.id = tempId;
    row.style.opacity = '0.5'; // Beri efek loading ringan

    // Hapus baris "Memuat riwayat permohonan..." atau "Belum ada riwayat permohonan."
    const existingMessageRow = listBody.querySelector('tr td[colspan="5"]');
    if (existingMessageRow) {
        existingMessageRow.parentNode.remove();
    }

    const tanggalDisplay = p.tanggal_pengajuan.toLocaleDateString('id-ID');

    row.insertCell(0).textContent = '...'; // Nomor sementara
    row.cells[0].setAttribute('data-label', 'NO');

    row.insertCell(1).textContent = tanggalDisplay;
    row.cells[1].setAttribute('data-label', 'TANGGAL');

    row.insertCell(2).textContent = p.jenis_surat;
    row.cells[2].setAttribute('data-label', 'JENIS SURAT');

    const statusCell = row.insertCell(3);
    statusCell.innerHTML = `
        <span style="color: var(--accent-color); font-weight: 600;">Mengirim...</span>
        <br>
        <small style="font-size: 0.8em; opacity: 0.8;">(Instan Update)</small>
    `;
    statusCell.setAttribute('data-label', 'STATUS');

    row.insertCell(4).textContent = 'Memuat...';
    row.cells[4].setAttribute('data-label', 'AKSI');
}


document.getElementById('form-permohonan').addEventListener('submit', async (e) => {
    e.preventDefault();

    const jenisSurat = document.getElementById('jenis_surat').value;
    const keperluan = document.getElementById('keperluan').value;

    if (!currentUserId || !auth.currentUser || !jenisSurat || !keperluan) {
        return tampilkanNotifikasi("Mohon lengkapi semua data dan pastikan Anda sudah login.", 'gagal');
    }

    const dataPermohonan = {
        id_user: currentUserId,
        data_pengaju: auth.currentUser.email,
        jenis_surat: jenisSurat,
        keperluan: keperluan,
        // Gunakan date lokal sementara untuk Optimistic Update, ServerTimestamp untuk Firebase
        tanggal_pengajuan: new Date(),
        status: "Menunggu Verifikasi",
        diverifikasi_oleh_admin_id: null,
        disetujui_oleh_kades_id: null,
        status_arsip: false,
    };

    // 1. **OPTIMISTIC UI UPDATE: TAMPILKAN DATA INSTAN DI RIWAYAT**
    const tempId = 'temp-' + Date.now(); // ID sementara 
    displayTemporaryPermohonan(dataPermohonan, tempId);


    try {
        // 2. KIRIM DATA ASLI KE FIREBASE (menggunakan ServerTimestamp)
        const firestoreData = { ...dataPermohonan,
            tanggal_pengajuan: firebase.firestore.FieldValue.serverTimestamp()
        };
        await db.collection("permohonan").add(firestoreData);

        // Catatan: Karena onSnapshot aktif, data temporary akan dihapus/diganti
        // oleh data asli dari Firebase secara otomatis setelah berhasil.

        tampilkanNotifikasi(`Permohonan berhasil diajukan! Status: Menunggu Verifikasi.`, 'sukses');
        document.getElementById('form-permohonan').reset();

    } catch (error) {
        // 3. JIKA GAGAL: HAPUS DATA SEMENTARA (REVERT OPTIMISTIC UPDATE)
        const tempRow = document.getElementById(tempId);
        if (tempRow) tempRow.remove();

        tampilkanNotifikasi("Gagal mengajukan permohonan: " + error.message, 'gagal');
    }
});

// Load dan Tampilkan Permohonan Milik Masyarakat
function loadPermohonanMasyarakat() {
    // Tambahkan pengecekan UserID di sini untuk mencegah error pada query Firebase
    if (!currentUserId) {
        document.querySelector('#permohonan-list tbody').innerHTML = '<tr><td colspan="5">Anda belum login atau data tidak dapat dimuat.</td></tr>';
        return;
    }

    db.collection("permohonan")
        .where("id_user", "==", currentUserId)
        .orderBy("tanggal_pengajuan", "desc")
        .onSnapshot((snapshot) => {
            const listBody = document.querySelector('#permohonan-list tbody');
            listBody.innerHTML = '';

            if (snapshot.empty) {
                listBody.innerHTML = '<tr><td colspan="5">Belum ada riwayat permohonan.</td></tr>';
                return;
            }

            let no = 1;

            snapshot.forEach((doc) => {
                const p = doc.data();
                const row = listBody.insertRow();

                // Tambahkan data-label untuk responsif CSS
                row.insertCell(0).textContent = no++;
                row.cells[0].setAttribute('data-label', 'NO');

                row.insertCell(1).textContent = p.tanggal_pengajuan ? p.tanggal_pengajuan.toDate().toLocaleDateString('id-ID') : 'N/A';
                row.cells[1].setAttribute('data-label', 'TANGGAL');

                row.insertCell(2).textContent = p.jenis_surat;
                row.cells[2].setAttribute('data-label', 'JENIS SURAT');

                const statusCell = row.insertCell(3);

                // --- Logika untuk menampilkan status + alasan ---
                let statusHtml = p.status;
                if (p.status === "Ditolak" && p.keterangan_status) {
                    statusHtml = `
                        <span style="color: var(--danger-color); font-weight: 600;">${p.status}</span>
                        <br>
                        <small style="font-size: 0.9em; opacity: 0.8;">(Alasan: ${p.keterangan_status})</small>
                    `;
                } else if (p.status === "Disetujui") {
                    // [FIXED] HTML/JSX harus di dalam backtick (`)
                    statusHtml = `<span style="color: var(--success-color); font-weight: 600;">${p.status}</span>`;
                } else if (p.status === "Diteruskan") {
                    // [FIXED] HTML/JSX harus di dalam backtick (`)
                    statusHtml = `<span style="color: var(--accent-color);">${p.status}</span>`;
                }

                statusCell.innerHTML = statusHtml;
                statusCell.setAttribute('data-label', 'STATUS');
                // --- Akhir logika status ---

                const aksiCell = row.insertCell(4);
                aksiCell.setAttribute('data-label', 'AKSI');

                if (p.status.includes("Disetujui")) {
                    const downloadBtn = document.createElement('button');
                    downloadBtn.textContent = 'Unduh Surat';
                    downloadBtn.style.backgroundColor = '#00bcd4'; // Warna aksen berbeda untuk tombol Download
                    downloadBtn.style.color = 'white';
                    downloadBtn.onclick = () => alert("Simulasi: File surat digital sedang diunduh.");
                    aksiCell.appendChild(downloadBtn);
                } else {
                    aksiCell.textContent = 'N/A';
                }
            });
        });
}

// Load dan Tampilkan Pengumuman Masyarakat (Umum)
function loadPengumumanMasyarakat() {
    db.collection("pengumuman")
        .orderBy("created_at", "desc")
        .limit(5)
        .onSnapshot((snapshot) => {
            if (!masyarakatPengumumanDiv) return;
            masyarakatPengumumanDiv.innerHTML = '';

            if (snapshot.empty) {
                masyarakatPengumumanDiv.innerHTML = '<p>Belum ada pengumuman yang dipublikasikan.</p>';
                return;
            }

            snapshot.forEach((doc) => {
                const p = doc.data();
                const div = document.createElement('div');
                div.classList.add('pengumuman-card'); // Menggunakan class pengumuman-card dari CSS

                const tanggal = p.created_at ? p.created_at.toDate().toLocaleDateString('id-ID') : 'N/A';

                div.innerHTML = `
                    <h4>${p.judul} <span style="font-size: 0.8em; color: #ffaa33; font-weight: 400;">(${p.tipe})</span></h4>
                    <p style="font-size: 13px; color: #6c757d; margin-bottom: 10px;">Dipublikasi: ${tanggal} oleh ${p.updated_by}</p>
                    <p>${p.konten.substring(0, 150)}...</p>
                `;
                masyarakatPengumumanDiv.appendChild(div);
            });
        });
}


// =======================================================
// D. FITUR ADMIN/KADES (SIA-06, SIA-07)
// =======================================================

// --- Fungsi Resolver Modal Kustom (Ganti Prompt) ---
function showRejectionModal() {
    return new Promise((resolve) => {
        // Tampilkan Modal
        customModal.classList.remove('hidden');
        modalAlasan.value = ''; // Reset input

        const handleSubmit = () => {
            const alasan = modalAlasan.value.trim();
            if (alasan) {
                customModal.classList.add('hidden');
                modalSubmitBtn.removeEventListener('click', handleSubmit);
                modalCancelBtn.removeEventListener('click', handleCancel);
                modalCloseBtn.removeEventListener('click', handleCancel);
                resolve(alasan);
            } else {
                alert("Alasan penolakan tidak boleh kosong.");
            }
        };

        const handleCancel = () => {
            customModal.classList.add('hidden');
            modalSubmitBtn.removeEventListener('click', handleSubmit);
            modalCancelBtn.removeEventListener('click', handleCancel);
            modalCloseBtn.removeEventListener('click', handleCancel);
            resolve(null); // Mengembalikan null jika dibatalkan
        };

        // Pasang Event Listeners
        modalSubmitBtn.addEventListener('click', handleSubmit);
        modalCancelBtn.addEventListener('click', handleCancel);
        modalCloseBtn.addEventListener('click', handleCancel);
    });
}


// Load dan Tampilkan Permohonan (Khusus Admin/Kades)
function loadPermohonanAdminKades() {
    db.collection("permohonan")
        .orderBy("tanggal_pengajuan", "asc")
        .onSnapshot((snapshot) => {
            if (!adminPermohonanListBody) return;
            adminPermohonanListBody.innerHTML = '';

            snapshot.forEach((doc) => {
                const p = doc.data();
                const row = adminPermohonanListBody.insertRow();

                // Tambahkan data-label untuk responsif CSS
                row.insertCell(0).textContent = doc.id.substring(0, 4);
                row.cells[0].setAttribute('data-label', 'ID Permohonan');
                row.insertCell(1).textContent = p.data_pengaju;
                row.cells[1].setAttribute('data-label', 'Pengaju');
                row.insertCell(2).textContent = p.jenis_surat;
                row.cells[2].setAttribute('data-label', 'Jenis Surat');

                let statusDisplay = p.status;
                if (p.status === "Ditolak" && p.keterangan_status) {
                    // [FIXED] Menggunakan backtick (`) untuk template literal
                    statusDisplay = `Ditolak (Alasan: ${p.keterangan_status})`;
                }
                row.insertCell(3).textContent = statusDisplay;
                row.cells[3].setAttribute('data-label', 'Status');

                const aksiCell = row.insertCell(4);
                aksiCell.setAttribute('data-label', 'Aksi Verifikasi/Persetujuan');

                if (userRole === USER_ROLES.ADMIN && p.status === "Menunggu Verifikasi") {
                    // Tombol Verifikasi (Aksen Emas/Soft Gold)
                    createActionButton(aksiCell, 'Verifikasi & Teruskan', 'verifikasi', doc.id, p.id_user, p.jenis_surat, '#ffaa33', '#1a2a47');
                    // Tombol Tolak (Danger/Merah)
                    createActionButton(aksiCell, 'Tolak', 'tolak', doc.id, p.id_user, p.jenis_surat, '#e91e63', 'white');
                } else if (userRole === USER_ROLES.KADES && p.status === "Diteruskan") {
                    // Tombol Setujui (Aksen Emas/Soft Gold)
                    createActionButton(aksiCell, 'Setujui', 'setujui', doc.id, p.id_user, p.jenis_surat, '#ffaa33', '#1a2a47');
                } else {
                    aksiCell.textContent = p.status;
                }
            });
        });
}

// Membuat Tombol Aksi Admin/Kades (dengan warna spesifik)
function createActionButton(cell, text, actionType, docId, targetUserId, jenisSurat, bgColor, textColor) {
    const btn = document.createElement('button');
    btn.textContent = text;
    btn.style.marginRight = '8px';
    btn.style.backgroundColor = bgColor;
    btn.style.color = textColor;

    btn.onclick = () => handlePermohonanAction(actionType, docId, targetUserId, jenisSurat);
    cell.appendChild(btn);
}

// Handler Aksi Admin/Kades
async function handlePermohonanAction(actionType, docId, targetUserId, jenisSurat) {
    const permohonanRef = db.collection('permohonan').doc(docId);
    let newStatus = '';
    let updateData = {};
    let alasan = null;

    if (actionType === 'verifikasi') {
        newStatus = "Diteruskan";
        updateData = {
            status: newStatus,
            diverifikasi_oleh_admin_id: currentUserId
        };
    } else if (actionType === 'tolak') {
        newStatus = "Ditolak";

        // MENGGANTI PROMPT() dengan MODAL KUSTOM
        alasan = await showRejectionModal();

        if (!alasan) return; // Batalkan jika user tidak mengisi atau membatalkan modal

        updateData = {
            status: newStatus,
            keterangan_status: alasan
        };
    } else if (actionType === 'setujui') {
        newStatus = "Disetujui";
        updateData = {
            status: newStatus,
            disetujui_oleh_kades_id: currentUserId
        };
    } else {
        return;
    }

    try {
        // 1. Update status permohonan
        await permohonanRef.update(updateData);
        // [FIXED] Menggunakan backtick (`) untuk template literal
        tampilkanNotifikasi(`Permohonan ${docId.substring(0, 4)} berhasil diubah status menjadi ${newStatus}.`, 'sukses');

        // 2. Kirim notifikasi pribadi ke user
        // [FIXED] Menggunakan backtick (`) untuk template literal
        let pesanNotif = `Permohonan ${jenisSurat} Anda telah ${newStatus}.`;
        if (newStatus === 'Ditolak') {
            // [FIXED] Menggunakan backtick (`) untuk template literal
            pesanNotif = `Permohonan ${jenisSurat} Anda ${newStatus}. Alasan: ${alasan}`;
        } else if (newStatus === 'Disetujui') {
            // [FIXED] Menggunakan backtick (`) untuk template literal
            pesanNotif = `SELAMAT! Permohonan ${jenisSurat} Anda telah ${newStatus} dan siap diunduh.`;
        }
        await kirimNotifikasi(targetUserId, pesanNotif, docId);

    } catch (error) {
        tampilkanNotifikasi("Gagal memperbarui status: " + error.message, 'gagal');
    }
}


// =======================================================
// E. FITUR MANAJEMEN DATA PENDUDUK (CRUD) - KHUSUS ADMIN
// =======================================================

// READ (Membaca Data Penduduk)
function loadPendudukAdmin() {
    db.collection("penduduk").onSnapshot((snapshot) => {
        if (!pendudukListBody) return;

        pendudukListBody.innerHTML = '';

        snapshot.forEach((doc) => {
            const data = doc.data();
            const row = pendudukListBody.insertRow();

            row.insertCell(0).textContent = data.nik;
            row.cells[0].setAttribute('data-label', 'NIK');
            row.insertCell(1).textContent = data.nama;
            row.cells[1].setAttribute('data-label', 'Nama');
            row.insertCell(2).textContent = data.alamat;
            row.cells[2].setAttribute('data-label', 'Alamat');


            const aksiCell = row.insertCell(3);
            aksiCell.setAttribute('data-label', 'Aksi');

            // --- LOGIKA PEMERIKSAAN PERAN (USER ROLE GUARD) ---
            if (userRole === USER_ROLES.ADMIN) {
                // Tombol Edit
                const editBtn = document.createElement('button');
                editBtn.textContent = 'Edit';
                editBtn.style.marginRight = '8px';
                editBtn.style.backgroundColor = '#ffaa33'; // Aksen Emas
                editBtn.style.color = '#1a2a47'; // Teks Deep Navy
                editBtn.onclick = () => loadPendudukToForm(doc.id, data);
                aksiCell.appendChild(editBtn);

                // Tombol Delete
                const deleteBtn = document.createElement('button');
                deleteBtn.textContent = 'Hapus';
                deleteBtn.style.backgroundColor = '#f44336'; // Merah
                deleteBtn.onclick = () => deletePenduduk(doc.id, data.nama);
                aksiCell.appendChild(deleteBtn);
            } else if (userRole === USER_ROLES.KADES) {
                // Kades hanya melihat data, tidak bisa CRUD Penduduk
                aksiCell.textContent = 'Akses Terbatas';
            }
            // --- AKHIR LOGIKA PEMERIKSAAN PERAN ---
        });
    });
}


// CREATE / UPDATE (Menambah / Mengubah Data Penduduk)
if (formPenduduk) {
    formPenduduk.addEventListener('submit', async (e) => {
        e.preventDefault();

        const id = pendudukIdInput.value;
        const nama = document.getElementById('penduduk-nama').value;
        const nik = document.getElementById('penduduk-nik').value;
        const alamat = document.getElementById('penduduk-alamat').value;

        if (userRole !== USER_ROLES.ADMIN) return tampilkanNotifikasi("Akses ditolak. Hanya Admin.", 'gagal'); // Guard

        const pendudukData = {
            nama,
            nik,
            alamat,
            updated_at: firebase.firestore.FieldValue.serverTimestamp()
        };

        try {
            if (id) {
                await db.collection("penduduk").doc(id).update(pendudukData);
                // [FIXED] Menggunakan backtick (`) untuk template literal
                tampilkanNotifikasi(`Data ${nama} berhasil diperbarui.`, 'sukses');
            } else {
                await db.collection("penduduk").add({ ...pendudukData,
                    created_at: firebase.firestore.FieldValue.serverTimestamp()
                });
                // [FIXED] Menggunakan backtick (`) untuk template literal
                tampilkanNotifikasi(`Penduduk ${nama} berhasil ditambahkan.`, 'sukses');
            }

            formPenduduk.reset();
            pendudukIdInput.value = '';
            btnSubmitPenduduk.textContent = 'Tambah Penduduk';
            btnCancelEdit.classList.add('hidden');

        } catch (error) {
            tampilkanNotifikasi("Gagal menyimpan data penduduk: " + error.message, 'gagal');
        }
    });
}


// Load data ke formulir untuk Edit
function loadPendudukToForm(id, data) {
    pendudukIdInput.value = id;
    document.getElementById('penduduk-nama').value = data.nama;
    document.getElementById('penduduk-nik').value = data.nik;
    document.getElementById('penduduk-alamat').value = data.alamat;

    btnSubmitPenduduk.textContent = 'Simpan Perubahan';
    btnCancelEdit.classList.remove('hidden');
}

// Batal Edit
if (btnCancelEdit) {
    btnCancelEdit.addEventListener('click', () => {
        formPenduduk.reset();
        pendudukIdInput.value = '';
        btnSubmitPenduduk.textContent = 'Tambah Penduduk';
        btnCancelEdit.classList.add('hidden');
    });
}

// DELETE (Menghapus Data)
async function deletePenduduk(id, nama) {
    if (userRole !== USER_ROLES.ADMIN) return tampilkanNotifikasi("Akses ditolak. Hanya Admin.", 'gagal'); // Guard

    // [FIXED] Menggunakan backtick (`) untuk template literal
    if (confirm(`Anda yakin ingin menghapus data penduduk ${nama}?`)) {
        try {
            await db.collection("penduduk").doc(id).delete();
            // [FIXED] Menggunakan backtick (`) untuk template literal
            tampilkanNotifikasi(`Data ${nama} berhasil dihapus.`, 'sukses');
        } catch (error) {
            tampilkanNotifikasi("Gagal menghapus data penduduk: " + error.message, 'gagal');
        }
    }
}


// =======================================================
// F. FITUR INFORMASI DAN PENGUMUMAN (CRUD) - KHUSUS ADMIN
// =======================================================

// --- CREATE / UPDATE (Admin) ---
if (formPengumuman) {
    formPengumuman.addEventListener('submit', async (e) => {
        e.preventDefault();

        const id = pengumumanIdInput.value;
        const judul = document.getElementById('pengumuman-judul').value;
        const tipe = document.getElementById('pengumuman-tipe').value;
        const konten = document.getElementById('pengumuman-konten').value;

        if (userRole !== USER_ROLES.ADMIN) return tampilkanNotifikasi("Akses ditolak. Hanya Admin yang dapat mempublikasikan.", 'gagal'); // Guard

        const pengumumanData = {
            judul,
            tipe,
            konten,
            updated_by: auth.currentUser.email
        };

        try {
            if (id) {
                // UPDATE
                await db.collection("pengumuman").doc(id).update(pengumumanData);
                // [FIXED] Menggunakan backtick (`) untuk template literal
                tampilkanNotifikasi(`Pengumuman "${judul}" berhasil diperbarui.`, 'sukses');
            } else {
                // CREATE
                await db.collection("pengumuman").add({ ...pengumumanData,
                    created_at: firebase.firestore.FieldValue.serverTimestamp()
                });
                // [FIXED] Menggunakan backtick (`) untuk template literal
                tampilkanNotifikasi(`Pengumuman "${judul}" berhasil dipublikasikan.`, 'sukses');
            }

            resetPengumumanForm();

        } catch (error) {
            tampilkanNotifikasi("Gagal menyimpan pengumuman: " + error.message, 'gagal');
        }
    });
}

// READ Pengumuman (Admin View)
function loadPengumumanAdmin() {
    db.collection("pengumuman")
        .orderBy("created_at", "desc")
        .onSnapshot((snapshot) => {
            if (!adminPengumumanListBody) return;
            adminPengumumanListBody.innerHTML = '';

            snapshot.forEach((doc) => {
                const data = doc.data();
                const docId = doc.id;
                const tanggal = data.created_at ? data.created_at.toDate().toLocaleDateString('id-ID') : 'N/A';

                const row = adminPengumumanListBody.insertRow();

                row.insertCell(0).textContent = data.tipe;
                row.cells[0].setAttribute('data-label', 'Tipe');
                row.insertCell(1).textContent = data.judul;
                row.cells[1].setAttribute('data-label', 'Judul');
                row.insertCell(2).textContent = tanggal;
                row.cells[2].setAttribute('data-label', 'Tanggal');

                const aksiCell = row.insertCell(3);
                aksiCell.setAttribute('data-label', 'Aksi');

                // Tombol Edit
                const editBtn = document.createElement('button');
                editBtn.textContent = 'Edit';
                editBtn.style.marginRight = '8px';
                editBtn.style.backgroundColor = '#ffaa33'; // Aksen Emas
                editBtn.style.color = '#1a2a47'; // Teks Deep Navy
                editBtn.onclick = () => loadPengumumanToForm(docId, data);
                aksiCell.appendChild(editBtn);

                // Tombol Delete
                const deleteBtn = document.createElement('button');
                deleteBtn.textContent = 'Hapus';
                deleteBtn.style.backgroundColor = '#f44336'; // Merah
                deleteBtn.onclick = () => deletePengumuman(docId, data.judul);
                aksiCell.appendChild(deleteBtn);
            });
        });
}

// Load data ke formulir untuk Edit
function loadPengumumanToForm(id, data) {
    pengumumanIdInput.value = id;
    document.getElementById('pengumuman-judul').value = data.judul;
    document.getElementById('pengumuman-tipe').value = data.tipe;
    document.getElementById('pengumuman-konten').value = data.konten;

    btnSubmitPengumuman.textContent = 'Simpan Perubahan Pengumuman';
    btnCancelPengumuman.classList.remove('hidden');
}

// Batal Edit Pengumuman
if (btnCancelPengumuman) {
    btnCancelPengumuman.addEventListener('click', resetPengumumanForm);
}

function resetPengumumanForm() {
    if (formPengumuman) formPengumuman.reset();
    pengumumanIdInput.value = '';
    btnSubmitPengumuman.textContent = 'Publikasikan';
    btnCancelPengumuman.classList.add('hidden');
}

// --- DELETE (Admin) ---
async function deletePengumuman(id, judul) {
    if (userRole !== USER_ROLES.ADMIN) return tampilkanNotifikasi("Akses ditolak. Hanya Admin.", 'gagal'); // Guard

    // [FIXED] Menggunakan backtick (`) untuk template literal
    if (confirm(`Anda yakin ingin menghapus pengumuman "${judul}"?`)) {
        try {
            await db.collection("pengumuman").doc(id).delete();
            // [FIXED] Menggunakan backtick (`) untuk template literal
            tampilkanNotifikasi(`Pengumuman "${judul}" berhasil dihapus.`, 'sukses');
        } catch (error) {
            tampilkanNotifikasi("Gagal menghapus pengumuman: " + error.message, 'gagal');
        }
    }
}


// =======================================================
// G. FUNGSI TAMBAHAN/UTILITY (Placeholder Kirim Notifikasi)
// =======================================================

// Fungsi ini ditambahkan karena dipanggil di D. FITUR ADMIN/KADES
async function kirimNotifikasi(targetUserId, pesan, docIdPermohonan) {
    // [FIXED] Menggunakan backtick (`) untuk template literal
    console.log(`Simulasi notifikasi berhasil dikirim ke ${targetUserId}: ${pesan} (Permohonan ID: ${docIdPermohonan.substring(0, 4)})`);
    // Placeholder. Implementasi sebenarnya akan melibatkan koleksi 'notifikasi'.
}