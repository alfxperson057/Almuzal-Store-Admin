/* AMZAI.STORE V2 - Fitur pengelolaan (khusus situs ADMIN)
   File ini hanya ada di repository amzai-admin.
   Kode login tidak ada di sini: diperiksa di server Apps Script. */

(function () {
    "use strict";

    var A = null;
    var API = String((window.AMZAI_CONFIG || {}).API || "");
    var TK = "amzai_admin_token";
    var token = "";

    try { token = sessionStorage.getItem(TK) || ""; } catch (e) { token = ""; }

    var esc = function (s) {
        return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
    };

    var $ = function (sel, root) { return (root || document).querySelector(sel); };

    var IC_EDIT =
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">' +
        '<path d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25zm17.7-10.2a1 1 0 000-1.41l-2.34-2.34a1 1 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';

    var IC_MORE =
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">' +
        '<circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';


    /* =====================================================
       1. KOMUNIKASI DENGAN SERVER
       ===================================================== */

    function call(action, data) {
        var body = Object.assign({ action: action, token: token }, data || {});

        return fetch(API, { method: "POST", body: JSON.stringify(body) })
            .then(function (r) {
                if (!r.ok) throw new Error("Koneksi ke server gagal (" + r.status + ").");

                return r.json();
            })
            .then(function (res) {
                if (res && res.ok) return res;

                var e = new Error((res && res.error) || "Permintaan gagal.");

                e.fromServer = true;
                e.code = res && res.code;

                if (e.code === "auth") lock("Sesi berakhir, silakan masuk lagi.");

                throw e;
            }, function (err) {
                if (err && err.fromServer) throw err;

                throw new Error("Tidak dapat terhubung ke server.");
            });
    }


    /* =====================================================
       2. LOGIN DAN SESI
       ===================================================== */

    var loginEl = null;

    function buildLogin() {
        loginEl = document.createElement("div");
        loginEl.className = "admlogin";
        loginEl.innerHTML =
            '<form class="admbox" novalidate>' +
            "<h2>Masuk Admin</h2>" +
            "<p>Masukkan kode admin untuk mengelola AMZAI.STORE.</p>" +
            '<div class="pw"><input type="password" id="admKode" autocomplete="current-password" ' +
            'placeholder="Kode admin" maxlength="200" aria-label="Kode admin">' +
            '<button type="button" class="eye" aria-label="Lihat sandi" aria-pressed="false"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button></div>' +
            '<button type="submit" class="btn">Masuk</button>' +
            '<p id="admMsg" role="status"></p>' +
            "</form>";

        document.body.appendChild(loginEl);

        $(".eye", loginEl).addEventListener("click", function () {
            var i = $("#admKode", loginEl), buka = i.type === "password";
            i.type = buka ? "text" : "password";
            this.setAttribute("aria-pressed", String(buka));
        });

        $("form", loginEl).addEventListener("submit", function (e) {
            e.preventDefault();
            doLogin();
        });
    }

    function lock(message) {
        token = "";

        try { sessionStorage.removeItem(TK); } catch (e) { /* abaikan */ }

        closeModal();

        if (loginEl) {
            loginEl.hidden = false;
            document.body.classList.add("admlocked");
            $("#admMsg", loginEl).textContent = message || "";

            var input = $("#admKode", loginEl);

            input.value = "";
            setTimeout(function () { input.focus(); }, 50);
        }
    }

    function unlock() {
        if (loginEl) loginEl.hidden = true;

        document.body.classList.remove("admlocked");
    }

    function doLogin() {
        var input = $("#admKode", loginEl);
        var msg = $("#admMsg", loginEl);
        var btn = $("button", loginEl);
        var kode = input.value;

        if (!kode) {
            msg.textContent = "Isi kode admin dulu.";
            return;
        }

        if (API.indexOf("http") !== 0) {
            msg.textContent = "Tautan Web App belum diisi di config.js.";
            return;
        }

        btn.disabled = true;
        msg.textContent = "Memeriksa...";

        fetch(API, { method: "POST", body: JSON.stringify({ action: "login", kode: kode }) })
            .then(function (r) {
                if (!r.ok) throw new Error("x");

                return r.json();
            })
            .then(function (res) {
                if (res && res.ok && res.token) {
                    token = res.token;

                    try { sessionStorage.setItem(TK, token); } catch (e) { /* abaikan */ }

                    input.value = "";
                    msg.textContent = "";
                    unlock();
                    A.refresh().catch(function () { /* data tetap tampil dari cache */ });
                } else {
                    msg.textContent = (res && res.error) || "Gagal masuk.";
                }
            })
            .catch(function () {
                msg.textContent = "Tidak dapat terhubung ke server.";
            })
            .then(function () {
                btn.disabled = false;
            });
    }

    function logout() {
        call("keluar").catch(function () { /* abaikan */ }).then(function () {
            lock("Anda sudah keluar.");
        });
    }

    function boot() {
        buildLogin();

        var bar = document.createElement("div");

        bar.className = "admbar";
        document.body.classList.add("isadmin");
        bar.innerHTML = '<span>Mode Admin</span><button type="button" id="admOut">Keluar</button>';
        document.body.appendChild(bar);

        $("#admOut").addEventListener("click", logout);

        if (!token || API.indexOf("http") !== 0) {
            lock(API.indexOf("http") !== 0 ? "Tautan Web App belum diisi di config.js." : "");
            return;
        }

        document.body.classList.add("admlocked");
        loginEl.hidden = true;

        call("cek").then(unlock).catch(function (e) {
            if (e && e.code !== "auth") lock(e.message);
        });
    }


    /* =====================================================
       3. TOAST, BUSY, KONFIRMASI
       ===================================================== */

    var toastTimer = 0;

    function toast(text, bad) {
        var t = $("#admToast");

        if (!t) {
            t = document.createElement("div");
            t.id = "admToast";
            t.setAttribute("role", "status");
            document.body.appendChild(t);
        }

        t.textContent = text;
        t.className = "admtoast show" + (bad ? " bad" : "");

        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { t.className = "admtoast"; }, bad ? 5000 : 2800);
    }

    function busy(text) {
        var b = $("#admBusy");

        if (!b) {
            b = document.createElement("div");
            b.id = "admBusy";
            b.className = "admbusy";
            document.body.appendChild(b);
        }

        b.innerHTML = '<div><i></i><span></span></div>';
        $("span", b).textContent = text || "Memproses...";
        b.hidden = false;
    }

    function unbusy() {
        var b = $("#admBusy");

        if (b) b.hidden = true;
    }

    function confirmBox(title, text, okText) {
        return new Promise(function (resolve) {
            var w = document.createElement("div");

            w.className = "admmodal";
            w.innerHTML =
                '<div class="admdlg small" role="alertdialog" aria-modal="true">' +
                "<h2>" + esc(title) + "</h2>" +
                "<p>" + esc(text) + "</p>" +
                '<div class="admbtns">' +
                '<button type="button" class="admbtn ghost" data-r="0">Batal</button>' +
                '<button type="button" class="admbtn danger" data-r="1">' + esc(okText) + "</button>" +
                "</div></div>";

            document.body.appendChild(w);
            document.body.classList.add("admopen");

            var done = function (v) {
                w.remove();
                document.body.classList.remove("admopen");
                document.removeEventListener("keydown", onKey);
                resolve(v);
            };

            var onKey = function (e) { if (e.key === "Escape") done(false); };

            document.addEventListener("keydown", onKey);

            w.addEventListener("click", function (e) {
                var b = e.target.closest("[data-r]");

                if (b) done(b.dataset.r === "1");
                else if (e.target === w) done(false);
            });

            $('[data-r="0"]', w).focus();
        });
    }


    /* =====================================================
       4. GAMBAR: BACA, KECILKAN
       ===================================================== */

    function readResize(file, max) {
        return new Promise(function (resolve, reject) {
            if (!file || !/^image\//.test(file.type)) {
                reject(new Error("File harus berupa gambar."));
                return;
            }

            var fr = new FileReader();

            fr.onerror = function () { reject(new Error("File tidak dapat dibaca.")); };

            fr.onload = function () {
                var im = new Image();

                im.onerror = function () {
                    reject(new Error("Gambar tidak dapat dibaca (format tidak didukung)."));
                };

                im.onload = function () {
                    var s = Math.min(1, max / Math.max(im.width, im.height));
                    var w = Math.max(1, Math.round(im.width * s));
                    var h = Math.max(1, Math.round(im.height * s));
                    var c = document.createElement("canvas");

                    c.width = w;
                    c.height = h;

                    var x = c.getContext("2d");

                    x.fillStyle = "#fff";
                    x.fillRect(0, 0, w, h);
                    x.drawImage(im, 0, 0, w, h);

                    resolve(c.toDataURL("image/jpeg", 0.85));
                };

                im.src = fr.result;
            };

            fr.readAsDataURL(file);
        });
    }


    /* =====================================================
       5. FORM (MODAL)
       ===================================================== */

    var modalEl = null;
    var modalKey = null;
    var cropOpen = false;

    function closeModal() {
        if (modalEl) {
            modalEl.remove();
            modalEl = null;
        }

        if (modalKey) {
            document.removeEventListener("keydown", modalKey);
            modalKey = null;
        }

        document.body.classList.remove("admopen");
    }

    function fieldHtml(f) {
        var h = '<div class="fld"><label for="f_' + f.k + '">' + esc(f.label) +
            (f.required ? " *" : "") + "</label>";

        if (f.type === "textarea") {
            h += '<textarea id="f_' + f.k + '" name="' + f.k + '" rows="' + (f.rows || 4) +
                '" maxlength="' + (f.max || 1000) + '"></textarea>';
        } else if (f.type === "select") {
            h += '<select id="f_' + f.k + '" name="' + f.k + '">' +
                f.options.map(function (o) {
                    return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + "</option>";
                }).join("") + "</select>";
        } else if (f.type === "image") {
            h += '<div class="imgf" data-k="' + f.k + '">' +
                '<div class="pv"></div>' +
                '<div class="ib">' +
                '<button type="button" class="admbtn" data-i="pick">Pilih foto</button>' +
                '<button type="button" class="admbtn ghost" data-i="del">Hapus foto</button>' +
                "</div>" +
                '<input type="file" accept="image/*" hidden></div>';
        } else if (f.type === "gallery") {
            h += '<div class="gal" data-k="' + f.k + '">' +
                '<div class="gl"></div>' +
                '<button type="button" class="admbtn" data-g="add">+ Tambah foto</button>' +
                '<input type="file" accept="image/*" multiple hidden></div>';
        } else {
            h += '<input id="f_' + f.k + '" name="' + f.k + '" type="' +
                (f.type === "number" ? "number" : f.type === "url" ? "url" : "text") + '"' +
                (f.type === "number" ? ' min="0" step="1" inputmode="numeric"' : "") +
                ' maxlength="' + (f.max || 300) + '" autocomplete="off">';
        }

        if (f.hint) h += '<small class="hint">' + esc(f.hint) + "</small>";

        return h + "</div>";
    }

    /**
     * cfg: { title, submit, done, fields[], values{}, validate(v), onSubmit(v) }
     * Foto baru baru diunggah saat tombol simpan ditekan.
     */
    function openForm(cfg) {
        closeModal();

        var st = { img: {}, gal: {} };
        var w = document.createElement("div");

        w.className = "admmodal";
        w.innerHTML =
            '<div class="admdlg" role="dialog" aria-modal="true">' +
            "<h2>" + esc(cfg.title) + "</h2>" +
            '<form novalidate>' +
            cfg.fields.map(fieldHtml).join("") +
            '<p class="admerr" role="alert"></p>' +
            '<div class="admbtns">' +
            '<button type="button" class="admbtn ghost" data-x="1">Batalkan</button>' +
            '<button type="submit" class="btn">' + esc(cfg.submit || "Simpan") + "</button>" +
            "</div></form></div>";

        document.body.appendChild(w);
        document.body.classList.add("admopen");
        modalEl = w;

        var form = $("form", w);
        var errEl = $(".admerr", w);
        var saving = false;
        var procCount = 0;

        modalKey = function (e) {
            if (e.key === "Escape" && !saving && !cropOpen) closeModal();
        };

        document.addEventListener("keydown", modalKey);

        var showErr = function (t) { errEl.textContent = t || ""; };

        /* nilai awal */
        cfg.fields.forEach(function (f) {
            var v = cfg.values ? cfg.values[f.k] : undefined;

            if (f.type === "image") {
                st.img[f.k] = {
                    cur: v && v.url ? { id: v.id || "", url: v.url } : null,
                    pend: ""
                };
                paintImg(f.k);
            } else if (f.type === "gallery") {
                st.gal[f.k] = (v || []).map(function (x) {
                    return { id: x.id || "", url: x.url };
                });
                paintGal(f.k);
            } else {
                var el = form.elements[f.k];

                if (el) el.value = v == null ? "" : v;
            }
        });

        function paintImg(k) {
            var box = $('.imgf[data-k="' + k + '"]', w);
            var s = st.img[k];
            var src = s.pend || (s.cur && window.AMZAI.safeUrl(s.cur.url)) || "";

            var cf = null;

            cfg.fields.forEach(function (f) { if (f.k === k) cf = f; });

            $(".pv", box).className = "pv" + (cf && cf.crop === "circle" ? " circ" : "");
            $(".pv", box).innerHTML = src
                ? '<img src="' + esc(src) + '" alt="Pratinjau">'
                : "<span>Belum ada foto</span>";

            $('[data-i="del"]', box).hidden = !src;
            $('[data-i="pick"]', box).textContent = src ? "Ganti foto" : "Pilih foto";
        }

        function paintGal(k) {
            var box = $('.gal[data-k="' + k + '"]', w);
            var list = st.gal[k];

            $(".gl", box).innerHTML = list.length
                ? list.map(function (it, i) {
                    var src = it.pend || window.AMZAI.safeUrl(it.url);

                    return '<div class="gi" data-n="' + i + '">' +
                        '<img src="' + esc(src) + '" alt="Foto ' + (i + 1) + '">' +
                        (i === 0 ? '<span class="gm">Utama</span>' : "") +
                        '<div class="gb">' +
                        (i === 0 ? "" : '<button type="button" data-g="main" title="Jadikan foto utama" aria-label="Jadikan foto utama">&#9733;</button>') +
                        '<button type="button" data-g="rm" title="Hapus foto" aria-label="Hapus foto">&times;</button>' +
                        "</div></div>";
                }).join("")
                : '<p class="gempty">Belum ada foto.</p>';
        }

        w.addEventListener("click", function (e) {
            if (saving) return;

            var x = e.target.closest("[data-x]");

            if (x || e.target === w) {
                closeModal();
                return;
            }

            var i = e.target.closest("[data-i]");

            if (i) {
                var boxI = i.closest(".imgf");
                var k = boxI.dataset.k;

                if (i.dataset.i === "pick") {
                    $("input[type=file]", boxI).click();
                } else {
                    st.img[k] = { cur: null, pend: "" };
                    paintImg(k);
                }

                return;
            }

            var g = e.target.closest("[data-g]");

            if (g) {
                var boxG = g.closest(".gal");
                var kg = boxG.dataset.k;

                if (g.dataset.g === "add") {
                    $("input[type=file]", boxG).click();
                    return;
                }

                var n = Number(g.closest(".gi").dataset.n);
                var arr = st.gal[kg];

                if (g.dataset.g === "rm") {
                    arr.splice(n, 1);
                } else if (g.dataset.g === "main") {
                    arr.unshift(arr.splice(n, 1)[0]);
                }

                paintGal(kg);
            }
        });

        w.addEventListener("change", function (e) {
            var input = e.target;

            if (input.type !== "file") return;

            var files = [].slice.call(input.files || []);

            input.value = "";

            if (!files.length) return;

            var cfgF = null;
            var box = input.closest(".imgf, .gal");

            cfg.fields.forEach(function (f) { if (f.k === box.dataset.k) cfgF = f; });

            showErr("");

            if (cfgF.type === "image" && cfgF.crop) {
                openCropper(files[0], cfgF.crop).then(function (dataUrl) {
                    if (!dataUrl) return;

                    st.img[cfgF.k].pend = dataUrl;
                    paintImg(cfgF.k);
                }).catch(function (err) {
                    showErr(err.message);
                });

                return;
            }

            procCount++;

            Promise.all(files.map(function (f) {
                return readResize(f, cfgF.maxSize || 1000);
            })).then(function (list) {
                if (cfgF.type === "image") {
                    st.img[cfgF.k].pend = list[0];
                    paintImg(cfgF.k);
                } else {
                    var arr = st.gal[cfgF.k];

                    list.forEach(function (d) {
                        if (arr.length < 15) arr.push({ pend: d });
                    });

                    if (arr.length >= 15) showErr("Maksimal 15 foto.");

                    paintGal(cfgF.k);
                }
            }).catch(function (err) {
                showErr(err.message);
            }).then(function () {
                procCount--;
            });
        });

        form.addEventListener("submit", function (e) {
            e.preventDefault();
            save();
        });

        function setSaving(on, text) {
            saving = on;

            [].forEach.call(w.querySelectorAll("button, input, textarea, select"), function (el) {
                el.disabled = on;
            });

            var sb = $('button[type="submit"]', w);

            sb.textContent = on ? (text || "Menyimpan...") : (cfg.submit || "Simpan");
        }

        function upload(dataUrl, uploaded) {
            return call("upload", { data: dataUrl, jenis: cfg.folder }).then(function (r) {
                uploaded.push(r.id);

                return { id: r.id, url: r.url };
            });
        }

        function save() {
            showErr("");

            if (procCount > 0) {
                showErr("Foto masih diproses, tunggu sebentar lalu tekan Simpan lagi.");
                return;
            }

            var vals = {};

            cfg.fields.forEach(function (f) {
                if (f.type === "image" || f.type === "gallery") return;

                var v = String(form.elements[f.k].value || "").trim();

                vals[f.k] = v;
            });

            for (var i = 0; i < cfg.fields.length; i++) {
                var f = cfg.fields[i];

                if (f.required && !vals[f.k]) {
                    showErr(f.label + " wajib diisi.");
                    form.elements[f.k].focus();
                    return;
                }
            }

            var bad = cfg.validate ? cfg.validate(vals) : "";

            if (bad) {
                showErr(bad);
                return;
            }

            var uploaded = [];
            var total = 0;
            var count = 0;

            cfg.fields.forEach(function (f) {
                if (f.type === "image" && st.img[f.k].pend) total++;
                if (f.type === "gallery") {
                    st.gal[f.k].forEach(function (it) { if (it.pend) total++; });
                }
            });

            setSaving(true, total ? "Mengunggah foto..." : "Menyimpan...");

            var step = function (p) {
                return p.then(function (r) {
                    count++;
                    setSaving(true, "Mengunggah foto " + Math.min(count + 1, total) + "/" + total + "...");

                    return r;
                });
            };

            var chain = Promise.resolve();

            cfg.fields.forEach(function (f) {
                if (f.type === "image") {
                    var s = st.img[f.k];

                    chain = chain.then(function () {
                        if (s.pend) {
                            return step(upload(s.pend, uploaded)).then(function (r) { vals[f.k] = r; });
                        }

                        vals[f.k] = s.cur ? { id: s.cur.id, url: s.cur.url } : { id: "", url: "" };
                    });
                } else if (f.type === "gallery") {
                    var arr = st.gal[f.k];

                    vals[f.k] = new Array(arr.length);

                    arr.forEach(function (it, idx) {
                        chain = chain.then(function () {
                            if (it.pend) {
                                return step(upload(it.pend, uploaded)).then(function (r) {
                                    vals[f.k][idx] = r;
                                });
                            }

                            vals[f.k][idx] = { id: it.id, url: it.url };
                        });
                    });
                }
            });

            chain
                .then(function () {
                    setSaving(true, "Menyimpan...");

                    return cfg.onSubmit(vals);
                })
                .then(function () {
                    closeModal();
                    toast(cfg.done || "Tersimpan.");

                    A.refresh().catch(function () {
                        toast("Tersimpan, tetapi data gagal dimuat ulang. Muat ulang halaman.", true);
                    });
                })
                .catch(function (err) {
                    /* Hanya bila server menolak, foto yang baru diunggah dibatalkan.
                       (Jika koneksi putus, server mungkin sudah menyimpan.) */
                    if (uploaded.length && err && err.fromServer && err.code !== "auth") {
                        call("hapusFile", { ids: uploaded }).catch(function () { /* dibersihkan otomatis nanti */ });
                    }

                    if (modalEl === w) {
                        setSaving(false);
                        showErr(err && err.message ? err.message : "Gagal menyimpan.");
                    }
                });
        }

        var first = form.querySelector("input, textarea, select");

        if (first) setTimeout(function () { first.focus(); }, 50);
    }



    /* =====================================================
       5b. EDITOR POTONG GAMBAR (crop, geser, zoom, pas)
       ===================================================== */

    function openCropper(file, shape) {
        return new Promise(function (resolve, reject) {
            if (!file || !/^image\//.test(file.type)) {
                reject(new Error("File harus berupa gambar."));
                return;
            }

            var url = URL.createObjectURL(file);
            var im = new Image();

            im.onerror = function () {
                URL.revokeObjectURL(url);
                reject(new Error("Gambar tidak dapat dibaca (format tidak didukung)."));
            };

            im.onload = function () { build(im, url); };
            im.src = url;

            function build(img, objUrl) {
                var V = Math.max(200, Math.min(300, Math.floor(window.innerWidth * 0.78)));
                var iw = img.naturalWidth;
                var ih = img.naturalHeight;
                var contain = Math.min(V / iw, V / ih);
                var cover = Math.max(V / iw, V / ih);
                var smin = contain;
                var smax = Math.max(cover * 4, contain * 1.5);
                var s = contain;
                var tx = 0;
                var ty = 0;

                var w = document.createElement("div");

                w.className = "admmodal admcrop";
                w.innerHTML =
                    '<div class="admdlg small" role="dialog" aria-modal="true">' +
                    "<h2>Atur posisi gambar</h2>" +
                    '<div class="cropvp ' + (shape === "circle" ? "circ" : "sq") + '" style="width:' + V + "px;height:" + V + 'px">' +
                    '<img alt="" draggable="false" style="width:' + iw + "px;height:" + ih + 'px">' +
                    '<div class="cropmask"></div></div>' +
                    '<input type="range" class="cropzoom" min="0" max="100" step="1" value="0" aria-label="Zoom">' +
                    '<div class="cropbtns">' +
                    '<button type="button" class="admbtn" data-c="fit">Pas (utuh)</button>' +
                    '<button type="button" class="admbtn" data-c="fill">Isi penuh</button></div>' +
                    '<p class="hint">Geser gambar untuk mengatur posisi dan gunakan slider untuk zoom. ' +
                    "Hanya bagian di dalam bingkai yang disimpan.</p>" +
                    '<div class="admbtns">' +
                    '<button type="button" class="admbtn ghost" data-c="cancel">Batalkan</button>' +
                    '<button type="button" class="btn" data-c="ok">Terapkan</button></div></div>';

                document.body.appendChild(w);
                cropOpen = true;

                var vp = $(".cropvp", w);
                var pic = $("img", vp);
                var zoom = $(".cropzoom", w);
                var pts = {};

                pic.src = objUrl;

                function clamp() {
                    var lx = V / 2 + (iw * s) / 2 - 24;
                    var ly = V / 2 + (ih * s) / 2 - 24;

                    tx = Math.max(-lx, Math.min(lx, tx));
                    ty = Math.max(-ly, Math.min(ly, ty));
                }

                function render() {
                    clamp();

                    pic.style.transform = "translate(-50%,-50%) translate(" + tx + "px," + ty + "px) scale(" + s + ")";
                    zoom.value = String(Math.round(100 * Math.log(s / smin) / Math.log(smax / smin)));
                }

                function setScale(ns) {
                    s = Math.max(smin, Math.min(smax, ns));
                    render();
                }

                function close(result) {
                    cropOpen = false;
                    document.removeEventListener("keydown", onKey, true);
                    w.remove();
                    URL.revokeObjectURL(objUrl);
                    resolve(result);
                }

                function onKey(e) {
                    if (e.key === "Escape") {
                        e.stopPropagation();
                        close(null);
                    }
                }

                document.addEventListener("keydown", onKey, true);

                function dist() {
                    var k = Object.keys(pts);

                    if (k.length < 2) return 0;

                    return Math.hypot(pts[k[0]].x - pts[k[1]].x, pts[k[0]].y - pts[k[1]].y);
                }

                vp.addEventListener("pointerdown", function (e) {
                    vp.setPointerCapture(e.pointerId);
                    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
                });

                vp.addEventListener("pointermove", function (e) {
                    if (!pts[e.pointerId]) return;

                    var ids = Object.keys(pts);

                    if (ids.length === 1) {
                        tx += e.clientX - pts[e.pointerId].x;
                        ty += e.clientY - pts[e.pointerId].y;
                        pts[e.pointerId] = { x: e.clientX, y: e.clientY };
                        render();
                    } else {
                        var before = dist();

                        pts[e.pointerId] = { x: e.clientX, y: e.clientY };

                        var after = dist();

                        if (before > 0 && after > 0) setScale(s * (after / before));
                    }
                });

                var up = function (e) { delete pts[e.pointerId]; };

                vp.addEventListener("pointerup", up);
                vp.addEventListener("pointercancel", up);

                vp.addEventListener("wheel", function (e) {
                    e.preventDefault();
                    setScale(s * (e.deltaY < 0 ? 1.08 : 1 / 1.08));
                }, { passive: false });

                zoom.addEventListener("input", function () {
                    s = smin * Math.pow(smax / smin, Number(zoom.value) / 100);
                    render();
                });

                w.addEventListener("click", function (e) {
                    var b = e.target.closest("[data-c]");

                    if (!b) return;

                    var c = b.dataset.c;

                    if (c === "fit") {
                        s = contain; tx = 0; ty = 0; render();
                    } else if (c === "fill") {
                        s = Math.max(smin, Math.min(smax, cover)); tx = 0; ty = 0; render();
                    } else if (c === "cancel") {
                        close(null);
                    } else if (c === "ok") {
                        var OUT = 640;
                        var k = OUT / V;
                        var cv = document.createElement("canvas");

                        cv.width = OUT;
                        cv.height = OUT;

                        var x = cv.getContext("2d");

                        x.fillStyle = "#fff";
                        x.fillRect(0, 0, OUT, OUT);
                        x.imageSmoothingQuality = "high";
                        x.drawImage(img, OUT / 2 + (tx - (iw * s) / 2) * k, OUT / 2 + (ty - (ih * s) / 2) * k, iw * s * k, ih * s * k);

                        close(cv.toDataURL("image/jpeg", 0.9));
                    }
                });

                render();
            }
        });
    }

    var okLink = function (v) { return !v || /^https?:\/\/\S+$/i.test(v); };


    /* =====================================================
       6. FORM PER JENIS DATA
       ===================================================== */

    function formBanner() {
        var p = A.state.profil;

        openForm({
            title: "Edit banner",
            done: "Banner disimpan.",
            fields: [
                { k: "nama", label: "Nama di banner", type: "text", required: true, max: 60 }
            ],
            values: { nama: p.nama },
            onSubmit: function (v) {
                return call("simpanProfil", { nama: v.nama });
            }
        });
    }


    function formFooter() {
        var p = A.state.profil;
        var f = [
            { k: "footerNama", label: "Nama brand", type: "text", required: true, max: 60 },
            { k: "wa", label: "Nomor HP / WhatsApp", type: "text", max: 30, hint: "Contoh: +62 815-7383-7213" },
            { k: "tiktok", label: "Tautan TikTok", type: "url", max: 500 },
            { k: "instagram", label: "Tautan Instagram", type: "url", max: 500 },
            { k: "facebook", label: "Tautan Facebook", type: "url", max: 500 },
            { k: "telegram", label: "Tautan Telegram", type: "url", max: 500 },
            { k: "discord", label: "Tautan Discord", type: "url", max: 500, hint: "Tautan yang dikosongkan tidak ditampilkan di footer." }
        ];

        openForm({
            title: "Edit footer",
            done: "Footer disimpan.",
            fields: f,
            values: {
                footerNama: p.footerNama, wa: p.wa, tiktok: p.tiktok, instagram: p.instagram,
                facebook: p.facebook, telegram: p.telegram, discord: p.discord
            },
            validate: function (v) {
                var bad = "";

                ["tiktok", "instagram", "facebook", "telegram", "discord"].forEach(function (k) {
                    if (!okLink(v[k])) bad = "Tautan " + k + " harus diawali http:// atau https://";
                });

                return bad;
            },
            onSubmit: function (v) {
                return call("simpanProfil", v);
            }
        });
    }

    function formBrand(item) {
        openForm({
            title: item ? "Edit brand" : "Tambah brand",
            done: item ? "Brand disimpan." : "Brand ditambahkan.",
            folder: "logo",
            fields: [
                { k: "nama", label: "Nama brand", type: "text", required: true, max: 80 },
                { k: "deskripsi", label: "Deskripsi singkat", type: "textarea", rows: 3, max: 300 },
                {
                    k: "logo", label: "Logo brand", type: "image", crop: "circle", maxSize: 700,
                    hint: "Ditampilkan bulat. Atur posisi gambar di dalam bingkai sebelum disimpan."
                }
            ],
            values: item
                ? { nama: item.nama, deskripsi: item.deskripsi, logo: { id: item.logoId, url: item.logoUrl } }
                : {},
            onSubmit: function (v) {
                return call("simpanBrand", {
                    id: item ? item.id : "", nama: v.nama, deskripsi: v.deskripsi, logo: v.logo
                });
            }
        });
    }

    /* Produk brand (bisa diedit) dan promo (hanya tambah). */
    function formProduk(item, promo) {
        var brandId = item ? item.brandId : A.id;

        if (!promo && !brandId) {
            toast("Buka halaman brand dulu untuk menambah produk.", true);
            return;
        }

        openForm({
            title: promo ? (item ? "Edit produk promo" : "Tambah produk promo") : (item ? "Edit produk" : "Tambah produk"),
            done: item ? "Produk disimpan." : "Produk ditambahkan.",
            folder: promo ? "promo" : "produk",
            fields: [
                { k: "nama", label: "Nama produk", type: "text", required: true, max: 200 },
                { k: "linkShopee", label: "Link Shopee", type: "url", max: 500 },
                { k: "hargaShopee", label: "Harga di Shopee (Rp)", type: "number", max: 12 },
                { k: "hargaAwalShopee", label: "Potongan Shopee: harga sebelum turun (Rp)", type: "number", max: 15, hint: "Contoh: harga 80000, isi 100000. Kosongkan bila tidak ada potongan." },
                { k: "linkTiktok", label: "Link TikTok", type: "url", max: 500 },
                { k: "hargaTiktok", label: "Harga di TikTok (Rp)", type: "number", max: 12, hint: "Isi minimal satu platform. Harga wajib bila link diisi." },
                { k: "hargaAwalTiktok", label: "Potongan TikTok: harga sebelum turun (Rp)", type: "number", max: 15, hint: "Contoh: harga 80000, isi 100000. Kosongkan bila tidak ada potongan." },
                {
                    k: "deskripsi", label: "Deskripsi", type: "textarea", rows: 8, max: 8000,
                    hint: "## Judul bagian, - poin daftar, **teks tebal**. Baris kosong = paragraf baru."
                },
                { k: "foto", label: "Upload foto produk (foto pertama = foto utama)", type: "gallery", maxSize: 1000 }
            ],
            values: item
                ? {
                    nama: item.nama, linkShopee: item.linkShopee, hargaShopee: item.hargaShopee || "", hargaAwalShopee: item.hargaAwalShopee || "",
                    linkTiktok: item.linkTiktok, hargaTiktok: item.hargaTiktok || "", hargaAwalTiktok: item.hargaAwalTiktok || "",
                    deskripsi: item.deskripsi, foto: item.foto
                }
                : {},
            validate: function (v) {
                if (!v.linkShopee && !v.linkTiktok) return "Isi minimal satu link (Shopee atau TikTok).";
                if (!okLink(v.linkShopee)) return "Link Shopee harus diawali http:// atau https://";
                if (!okLink(v.linkTiktok)) return "Link TikTok harus diawali http:// atau https://";
                if (v.hargaAwalShopee && !(Number(v.hargaAwalShopee) > Number(v.hargaShopee))) return "Potongan Shopee harus lebih besar dari harganya.";
                if (v.hargaAwalTiktok && !(Number(v.hargaAwalTiktok) > Number(v.hargaTiktok))) return "Potongan TikTok harus lebih besar dari harganya.";
                if (v.linkShopee && !(Number(v.hargaShopee) > 0)) return "Isi harga di Shopee.";
                if (v.linkTiktok && !(Number(v.hargaTiktok) > 0)) return "Isi harga di TikTok.";

                return "";
            },
            onSubmit: function (v) {
                var body = {
                    nama: v.nama, linkShopee: v.linkShopee, hargaShopee: Number(v.hargaShopee) || 0, hargaAwalShopee: Number(v.hargaAwalShopee) || 0,
                    linkTiktok: v.linkTiktok, hargaTiktok: Number(v.hargaTiktok) || 0, hargaAwalTiktok: Number(v.hargaAwalTiktok) || 0,
                    deskripsi: v.deskripsi, foto: v.foto
                };

                if (promo) {
                    body.id = item ? item.id : "";
                    return call("simpanPromo", body);
                }

                body.id = item ? item.id : "";
                body.brandId = brandId;

                return call("simpanProduk", body);
            }
        });
    }

    function formExplore(item, kat) {
        openForm({
            title: item ? "Edit Explore" : "Tambah Explore",
            done: item ? "Data disimpan." : "Data ditambahkan.",
            folder: "logo",
            fields: [
                {
                    k: "kategori", label: "Kategori", type: "select",
                    options: [["komunitas", "Komunitas (grup WA/Telegram/saluran, dll)"], ["jualan", "Jualan (Lynk.id, Shopee, TikTok Shop, dll)"]]
                },
                { k: "nama", label: "Nama", type: "text", required: true, max: 80 },
                { k: "deskripsi", label: "Deskripsi", type: "textarea", rows: 6, max: 1500, hint: "Boleh panjang. Di kartu akan dipotong dengan tombol Selengkapnya." },
                { k: "url", label: "Tautan", type: "url", required: true, max: 500 },
                {
                    k: "logo", label: "Logo", type: "image", crop: "circle", maxSize: 700,
                    hint: "Ditampilkan bulat. Atur posisi gambar sebelum disimpan."
                }
            ],
            values: item
                ? {
                    kategori: item.kategori, nama: item.nama, deskripsi: item.deskripsi,
                    url: item.url, logo: { id: item.logoId, url: item.logoUrl }
                }
                : { kategori: kat || "komunitas" },
            validate: function (v) {
                return okLink(v.url) ? "" : "Tautan harus diawali http:// atau https://";
            },
            onSubmit: function (v) {
                return call("simpanExplore", {
                    id: item ? item.id : "", kategori: v.kategori, nama: v.nama,
                    deskripsi: v.deskripsi, url: v.url, logo: v.logo
                });
            }
        });
    }

    function listOf(type) {
        return type === "brand" ? A.state.brand
            : type === "produk" ? A.state.produk
            : type === "promo" ? A.state.promo
            : type === "explore" ? A.state.explore : [];
    }

    function edit(type, id) {
        if (type === "profil") return formBanner();
        if (type === "footer") return formFooter();

        var item = A.find(listOf(type), id);

        if (!item) {
            toast("Data tidak ditemukan. Muat ulang halaman.", true);
            return;
        }

        if (type === "brand") formBrand(item);
        else if (type === "produk") formProduk(item, false);
        else if (type === "explore") formExplore(item);
        else if (type === "promo") formProduk(item, true);
    }

    function add(type, kat) {
        if (type === "brand") formBrand(null);
        else if (type === "produk") formProduk(null, false);
        else if (type === "promo") formProduk(null, true);
        else if (type === "explore") formExplore(null, kat);
    }


    /* =====================================================
       7. HAPUS
       ===================================================== */

    function hapus(type, id) {
        var item = A.find(listOf(type), id);

        if (!item) {
            toast("Data tidak ditemukan. Muat ulang halaman.", true);
            return;
        }

        var title, text, action;

        if (type === "brand") {
            var n = A.state.produk.filter(function (p) {
                return String(p.brandId) === String(item.id);
            }).length;

            title = "Hapus brand?";
            text = 'Brand "' + item.nama + '" beserta ' + n +
                " produk di dalamnya dan semua fotonya akan dihapus. Tindakan ini tidak bisa dibatalkan.";
            action = "hapusBrand";
        } else if (type === "produk" || type === "promo") {
            title = "Hapus produk?";
            text = 'Produk "' + item.nama +
                '" beserta foto utama dan semua foto galerinya akan dihapus. Tindakan ini tidak bisa dibatalkan.';
            action = type === "promo" ? "hapusPromo" : "hapusProduk";
        } else {
            title = "Hapus data?";
            text = '"' + item.nama + '" beserta logonya akan dihapus. Tindakan ini tidak bisa dibatalkan.';
            action = "hapusExplore";
        }

        confirmBox(title, text, "Hapus").then(function (ok) {
            if (!ok) return;

            busy("Menghapus...");

            call(action, { id: item.id })
                .then(function (res) {
                    unbusy();

                    var info = "Terhapus.";

                    if (res.fileGagal) {
                        info = "Terhapus. " + res.fileGagal + " file akan dibersihkan otomatis.";
                    }

                    toast(info);

                    if (type === "brand" && A.page === "brand" && A.id) {
                        window.location.href = "brand.html";
                    } else if ((type === "produk" || type === "promo") && A.page === "produk") {
                        window.location.href = type === "promo"
                            ? "index.html#promo"
                            : "brand.html?id=" + encodeURIComponent(item.brandId);
                    } else {
                        return A.refresh();
                    }
                })
                .catch(function (err) {
                    unbusy();
                    toast(err.message, true);
                });
        });
    }


    /* =====================================================
       8. IKON PENSIL, MENU TITIK TIGA, TOMBOL TAMBAH
       ===================================================== */

    function tools(type, item) {
        var label = type === "profil" ? "Edit banner" : type === "footer" ? "Edit footer" : "Edit";
        var h = '<span class="tools" data-type="' + type + '" data-id="' + esc(item.id) + '">';

        /* Promo hanya bisa ditambah dan dihapus, jadi tanpa pensil. */
       
            h += '<span class="tb" role="button" tabindex="0" data-act="edit" title="' + label +
             '" aria-label="' + label + '">' + IC_EDIT + "</span>";
        

        if (type !== "profil" && type !== "footer") {
            h += '<span class="tb" role="button" tabindex="0" data-act="menu" title="Pilihan lainnya"' +
                ' aria-label="Pilihan lainnya" aria-haspopup="true">' + IC_MORE + "</span>";
        }

        return h + "</span>";
    }

    function addBtn(type, kat) {
        var label = {
            brand: "Tambah Brand",
            produk: "Tambah Produk",
            promo: "Tambah Promo",
            explore: kat === "jualan" ? "Tambah Jualan" : "Tambah Komunitas"
        }[type];

        return '<button type="button" class="admadd" data-act="add" data-type="' + type + '"' +
            (kat ? ' data-kat="' + kat + '"' : "") + ">+ " + label + "</button>";
    }

    var menuCtx = null;

    function closeMenu() {
        var m = $("#admMenu");

        if (m) m.remove();

        menuCtx = null;
    }

    function openMenu(btn, type, id) {
        closeMenu();

        var m = document.createElement("div");

        m.id = "admMenu";
        m.className = "admmenu";
        m.setAttribute("role", "menu");
        m.innerHTML =
            '<span role="menuitem" tabindex="0" data-act="mi-open">' +
            (type === "explore" ? "Buka tautan" : "Buka halaman") + "</span>" +
            '<span role="menuitem" tabindex="0" data-act="mi-del" class="danger">Hapus</span>';

        document.body.appendChild(m);

        var r = btn.getBoundingClientRect();
        var mw = m.offsetWidth;
        var mh = m.offsetHeight;
        var left = Math.min(Math.max(8, r.right - mw), window.innerWidth - mw - 8);
        var top = r.bottom + 6;

        if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 6);

        m.style.left = left + "px";
        m.style.top = top + "px";

        menuCtx = { type: type, id: id };
    }

    function openItem(type, id) {
        var item = A.find(listOf(type), id);

        if (!item) return;

        if (type === "brand") window.location.href = "brand.html?id=" + encodeURIComponent(item.id);
        else if (type === "produk") window.location.href = "produk.html?id=" + encodeURIComponent(item.id);
        else if (type === "promo") window.location.href = "produk.html?id=" + encodeURIComponent(item.id) + "&src=promo";
        else {
            var u = A.safeUrl(item.url);

            if (u) window.open(u, "_blank", "noopener");
        }
    }

    document.addEventListener("click", function (e) {
        var t = e.target.closest && e.target.closest("[data-act]");

        if (!t) {
            closeMenu();
            return;
        }

        /* Ikon di dalam kartu tidak boleh membuka kartu (tautan). */
        e.preventDefault();
        e.stopPropagation();

        var act = t.dataset.act;

        if (act === "mi-open" || act === "mi-del") {
            var c = menuCtx;

            closeMenu();

            if (!c) return;

            if (act === "mi-open") openItem(c.type, c.id);
            else hapus(c.type, c.id);

            return;
        }

        var h = t.closest("[data-type]");
        var type = h && h.dataset.type;
        var id = h && h.dataset.id;

        if (!type) return;

        if (act === "menu") {
            var same = $("#admMenu") && menuCtx && menuCtx.id === id && menuCtx.type === type;

            closeMenu();

            if (!same) openMenu(t, type, id);

            return;
        }

        closeMenu();

        if (act === "edit") edit(type, id);
        else if (act === "add") add(type, t.dataset.kat);
    }, true);

    document.addEventListener("keydown", function (e) {
        if ((e.key === "Enter" || e.key === " ") && e.target.dataset && e.target.dataset.act) {
            e.preventDefault();
            e.target.click();
        } else if (e.key === "Escape") {
            closeMenu();
        }
    });

    window.addEventListener("scroll", closeMenu, { passive: true });
    window.addEventListener("resize", closeMenu);


    /* =====================================================
       9. PINTU MASUK
       ===================================================== */

    window.AMZAI_ADMIN = {
        init: function (a) {
            A = a;
            boot();
        },
        tools: tools,
        addBtn: addBtn
    };

})();
