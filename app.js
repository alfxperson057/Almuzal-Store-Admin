/* Almuzal.Store V2 - Script utama
   Dipakai situs publik dan situs admin.
   Isi halaman dimuat dari Google Apps Script. */

(function () {
    "use strict";

    var B = document.body;
    var PAGE = B.dataset.page;
    var CFG = window.AMZAI_CONFIG || {};
    var API = String(CFG.API || "");
    var AD = window.AMZAI_ADMIN || null;
    var IC = window.AMZ_ICONS || {};

    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    var $ = function (s, r) { return (r || document).querySelector(s); };

    var esc = function (s) {
        return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
    };

    /* Hanya http(s) atau path relatif yang boleh dipakai sebagai src/href. */
    var safeUrl = function (u) {
        u = String(u == null ? "" : u).trim();

        if (!u) return "";
        if (/^https?:\/\//i.test(u)) return u;
        if (/^[a-z][a-z0-9+.\-]*:/i.test(u) || u.indexOf("//") === 0) return "";

        return u;
    };

    var num = function (n) { n = Number(n); return isFinite(n) && n > 0 ? n : 0; };
    var rupiah = function (n) { return "Rp " + (Number(n) || 0).toLocaleString("id-ID"); };

    var svg = function (name) {
        var i = IC[name];

        return i
            ? '<svg viewBox="0 0 ' + i[0] + " " + i[1] + '" aria-hidden="true" focusable="false"><path d="' + i[2] + '"/></svg>'
            : "";
    };

    var hargaMax = function (p) { return Math.max(num(p.hargaShopee), num(p.hargaTiktok)); };

    var params = new URLSearchParams(window.location.search);
    var ID = params.get("id") || "";
    var SRC = params.get("src") === "promo" ? "promo" : "brand";

    document.documentElement.classList.add("js");


    /* =====================================================
       1. DATA
       ===================================================== */

    var DEF = {
        nama: "Almuzal.Store",
        footerNama: "Almuzal.Store",
        wa: "",
        tiktok: "",
        instagram: "",
        facebook: "",
        telegram: "",
        discord: "",
        logoId: "",
        logoUrl: "image/logo-amzal.jpg"
    };

    var S = { profil: DEF, brand: [], produk: [], promo: [], explore: [] };
    var firstRender = true;
    var CACHE_KEY = "almuzal_data_v3";

    function apply(d) {
        var p = {};

        Object.keys(DEF).forEach(function (k) {
            p[k] = (d.profil && d.profil[k]) || DEF[k];
        });

        /* nilai yang sengaja dikosongkan di admin tidak boleh kembali ke bawaan */
        ["wa", "tiktok", "instagram", "facebook", "telegram", "discord"].forEach(function (k) {
            p[k] = (d.profil && d.profil[k]) || "";
        });

        S.profil = p;
        S.brand = d.brand || [];
        S.produk = d.produk || [];
        S.promo = d.promo || [];
        S.explore = d.explore || [];
    }

    function fetchData() {
        if (API.indexOf("http") !== 0) return Promise.reject(new Error("API belum diisi"));

        return fetch(API + "?action=data&_=" + Date.now())
            .then(function (r) {
                if (!r.ok) throw new Error("Gagal memuat data");

                return r.json();
            })
            .then(function (d) {
                if (!d || !d.ok) throw new Error("Format data tidak sesuai");

                try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(d)); } catch (e) { /* abaikan */ }

                return d;
            });
    }

    function refresh() {
        return fetchData().then(function (d) {
            apply(d);
            renderAll();
        });
    }

    var find = function (list, id) {
        for (var i = 0; i < list.length; i++) {
            if (String(list[i].id) === String(id)) return list[i];
        }

        return null;
    };

    var newest = function (list) {
        return list.slice().sort(function (a, b) {
            return String(b.dibuat || "").localeCompare(String(a.dibuat || ""));
        });
    };

    var tools = function (type, item) { return AD && AD.tools ? AD.tools(type, item) : ""; };
    var addBtn = function (type, kat) { return AD && AD.addBtn ? AD.addBtn(type, kat) : ""; };
    var rv = function () { return firstRender ? ' data-r="up"' : ""; };
    var emptyMsg = function (t) { return '<p class="kinfo empty">' + t + "</p>"; };

    function setText(id, t) {
        var el = document.getElementById(id);

        if (el) el.textContent = t;
    }


    /* =====================================================
       2. NAVBAR
       ===================================================== */

    var HOME = PAGE === "home";
    var NAV = [
        ["Home", "top", "home"],
        ["Brand", "brand", "grid"],
        ["Promo", "promo", "tag"],
        ["Explore", "explore", "compass"],
        ["Komentar", "komentar", "chat"]
    ];

    var nav = $("#nav");
    var navLinks = [];
    var navInd = null;
    var navChat = null;
    var navCur = -2;

    function navHref(i) {
        if (i === 4) return "komentar.html";

        return (HOME ? "" : "index.html") + "#" + NAV[i][1];
    }

    function buildNav() {
        if (!nav) return;

        nav.innerHTML =
            '<div class="nvbar">' +
            '<a class="nvname" href="' + navHref(0) + '" id="nvName"></a>' +
            '<div class="nvmenu"><span class="nvind"></span>' +
            NAV.map(function (n, i) {
                return '<a href="' + navHref(i) + '"' + (i === 4 ? ' class="mob"' : "") + ">" +
                    svg(n[2]) + "<span>" + n[0] + "</span></a>";
            }).join("") +
            "</div>" +
            '<a class="nvchat" href="komentar.html" aria-label="Komentar">' + svg("chat") + "</a>" +
            "</div>";

        navLinks = [].slice.call(nav.querySelectorAll(".nvmenu a"));
        navInd = $(".nvind", nav);
        navChat = $(".nvchat", nav);

        setTimeout(function () { if (navInd) navInd.classList.add("go"); }, 80);
        window.addEventListener("resize", moveInd);
    }

    function moveInd() {
        var a = navLinks[navCur];

        if (!navInd) return;

        if (!a || !a.offsetWidth) {
            navInd.style.opacity = "0";
            return;
        }

        navInd.style.width = a.offsetWidth + "px";
        navInd.style.transform = "translateX(" + a.offsetLeft + "px)";
        navInd.style.opacity = "1";
    }

    function setActive(i) {
        if (i === navCur) return;

        navCur = i;

        navLinks.forEach(function (a, k) { a.classList.toggle("on", k === i); });

        if (navChat) navChat.classList.toggle("on", i === 4);

        moveInd();
    }

    function navFixed() {
        if (PAGE === "brand") return 1;
        if (PAGE === "promo") return 2;
        if (PAGE === "explore") return 3;
        if (PAGE === "komentar") return 4;
        if (PAGE === "produk") return SRC === "promo" ? 2 : 1;

        return -1;
    }

    function spy() {
        var y = window.scrollY + window.innerHeight * 0.35;
        var idx = 0;

        ["top", "brand", "promo", "explore"].forEach(function (id, i) {
            var el = document.getElementById(id);

            if (el && !el.hidden && el.getBoundingClientRect().top + window.scrollY <= y) idx = i;
        });

        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) idx = 3;

        setActive(idx);
    }

    buildNav();

    if (HOME) {
        var ticking = false;

        window.addEventListener("scroll", function () {
            if (!ticking) {
                ticking = true;
                requestAnimationFrame(function () { ticking = false; spy(); });
            }
        }, { passive: true });

        spy();
    } else {
        setActive(navFixed());
    }


    /* =====================================================
       3. TYPEWRITER (nama di banner beranda)
       ===================================================== */

    var TW = { text: DEF.nama, started: false, fixed: false };

    function typer(element) {
        if (!element || TW.started) return;

        var target = element.querySelector(".tw");

        if (!target) return;

        TW.started = true;

        if (reduce) {
            TW.fixed = true;
            target.textContent = TW.text;
            return;
        }

        var i = 0;

        function type() {
            i = Math.min(i + 1, TW.text.length);
            target.textContent = TW.text.slice(0, i);

            if (i < TW.text.length) setTimeout(type, 90);
            else setTimeout(erase, 10000);
        }

        function erase() {
            i = Math.max(i - 1, 0);
            target.textContent = TW.text.slice(0, i);

            if (i > 0) setTimeout(erase, 45);
            else setTimeout(type, 800);
        }

        type();
    }


    /* =====================================================
       4. SCROLL REVEAL
       ===================================================== */

    var observer = null;

    if (!reduce && "IntersectionObserver" in window) {
        observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                if (e.isIntersecting) {
                    e.target.classList.add("in");
                    observer.unobserve(e.target);
                }
            });
        }, { threshold: 0.12 });
    }

    function reveal(root) {
        [].slice.call((root || document).querySelectorAll("[data-r]:not(.in)")).forEach(function (el) {
            if (observer) observer.observe(el);
            else el.classList.add("in");
        });
    }


    /* =====================================================
       5. KOMPONEN
       ===================================================== */

    var imgTag = function (url, alt) {
        var u = safeUrl(url);

        return u ? '<img src="' + esc(u) + '" alt="' + esc(alt) + '" loading="lazy">' : "";
    };

    function brandCard(b, withTools, reveal0) {
        return '<a class="card brand"' + (reveal0 ? rv() : "") +
            ' href="brand.html?id=' + encodeURIComponent(b.id) + '">' +
            '<div class="lg">' + imgTag(b.logoUrl, "Logo " + b.nama) + "</div>" +
            '<div class="bd"><h3>' + esc(b.nama) + "</h3><p>" + esc(b.deskripsi) + "</p></div>" +
            (withTools ? tools("brand", b) : "") + "</a>";
    }

    function prodCard(p, isPromo, withTools, reveal0) {
        var foto = p.foto && p.foto[0] ? p.foto[0].url : "";
        var pr = hargaMax(p);
        var href = "produk.html?id=" + encodeURIComponent(p.id) + (isPromo ? "&src=promo" : "");

        return '<a class="card"' + (reveal0 ? rv() : "") + ' href="' + href + '">' +
            '<div class="im">' +
            (safeUrl(foto) ? imgTag(foto, p.nama) : '<div class="imgph">Belum ada foto</div>') +
            "</div>" +
            '<div class="bd">' +
            (pr ? '<div class="pr"><span class="rp">' + rupiah(pr) + "</span>" + persen(p) + "</div>" : "") +
            "<h3>" + esc(p.nama) + "</h3></div>" +
            (withTools ? tools(isPromo ? "promo" : "produk", p) : "") + "</a>";
    }

    function exploreCard(e, withTools, reveal0) {
        return '<a class="card other ex"' + (reveal0 ? rv() : "") + ' data-xid="' + esc(e.id) + '"' +
            ' href="' + esc(safeUrl(e.url) || "#") + '" target="_blank" rel="noopener noreferrer">' +
            '<div class="lg">' + imgTag(e.logoUrl, "Logo " + e.nama) + "</div>" +
            '<div class="bd"><h3>' + esc(e.nama) + '</h3><p class="dc">' + esc(e.deskripsi) + "</p>" +
            '<span class="xmore" role="button" tabindex="0" hidden>Selengkapnya</span></div>' +
            (withTools ? tools("explore", e) : "") + "</a>";
    }

    /* Baris geser dengan tombol panah (beranda). */
    function rowHtml(cards) {
        return '<div class="hwrap" data-hw>' +
            '<button type="button" class="hbtn l" aria-label="Geser ke kiri" hidden>' + svg("prev") + "</button>" +
            '<div class="hrow">' + cards + "</div>" +
            '<button type="button" class="hbtn r" aria-label="Geser ke kanan" hidden>' + svg("next") + "</button>" +
            "</div>";
    }

    function bindRows() {
        [].forEach.call(document.querySelectorAll("[data-hw]"), function (w) {
            if (w._b) return;

            w._b = true;

            var row = $(".hrow", w);
            var l = $(".hbtn.l", w);
            var r = $(".hbtn.r", w);

            var upd = function () {
                var max = row.scrollWidth - row.clientWidth;

                l.hidden = row.scrollLeft <= 4;
                r.hidden = max <= 4 || row.scrollLeft >= max - 4;
            };

            l.addEventListener("click", function () {
                row.scrollBy({ left: -row.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" });
            });

            r.addEventListener("click", function () {
                row.scrollBy({ left: row.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" });
            });

            row.addEventListener("scroll", upd, { passive: true });
            window.addEventListener("resize", upd);

            [].forEach.call(row.querySelectorAll("img"), function (im) {
                im.addEventListener("load", upd);
            });

            setTimeout(upd, 60);
        });
    }

    /* "Selengkapnya" hanya muncul bila deskripsi terpotong. */
    function markClamp() {
        [].forEach.call(document.querySelectorAll(".card.ex .dc"), function (dc) {
            var more = dc.parentNode.querySelector(".xmore");

            if (more) more.hidden = !(dc.scrollHeight > dc.clientHeight + 1);
        });
    }

    var clampTimer = 0;

    window.addEventListener("resize", function () {
        clearTimeout(clampTimer);
        clampTimer = setTimeout(markClamp, 150);
    });

    function openExplore(item) {
        closeExplore();

        var m = document.createElement("div");

        m.className = "xm";
        m.id = "xm";
        m.innerHTML =
            '<div class="xmb" role="dialog" aria-modal="true">' +
            '<button type="button" class="xmx" aria-label="Tutup">&times;</button>' +
            '<div class="lg">' + imgTag(item.logoUrl, "Logo " + item.nama) + "</div>" +
            "<h3>" + esc(item.nama) + "</h3>" +
            '<div class="xt">' + esc(item.deskripsi) + "</div>" +
            (safeUrl(item.url)
                ? '<a class="btn" href="' + esc(safeUrl(item.url)) + '" target="_blank" rel="noopener noreferrer">Buka tautan</a>'
                : "") +
            "</div>";

        document.body.appendChild(m);
        B.classList.add("noscroll");

        m.addEventListener("click", function (e) {
            if (e.target === m || e.target.closest(".xmx")) closeExplore();
        });
    }

    function closeExplore() {
        var m = $("#xm");

        if (m) m.remove();

        B.classList.remove("noscroll");
    }

    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") closeExplore();

        if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("xmore")) {
            e.preventDefault();
            e.target.click();
        }
    });

    document.addEventListener("click", function (e) {
        var more = e.target.closest && e.target.closest(".xmore");

        if (!more) return;

        e.preventDefault();
        e.stopPropagation();

        var card = more.closest(".card.ex");
        var item = card && find(S.explore, card.dataset.xid);

        if (item) openExplore(item);
    }, true);


    /* =====================================================
       6. FOOTER
       ===================================================== */

    function waLink(wa) {
        var d = String(wa).replace(/\D/g, "");

        if (!d) return "";
        if (d.charAt(0) === "0") d = "62" + d.slice(1);

        return "https://wa.me/" + d;
    }

    function renderFooter() {
        var ft = $("#ft");

        if (!ft) return;

        var p = S.profil;
        var soc = ["tiktok", "instagram", "facebook", "telegram", "discord"].filter(function (k) {
            return safeUrl(p[k]);
        });

        ft.innerHTML =
            '<div class="wrap ft-in">' +
            '<div class="ft-l">' +
            (p.wa
                ? '<a class="ftwa" href="' + esc(waLink(p.wa)) + '" target="_blank" rel="noopener noreferrer">' +
                  svg("whatsapp") + "<span>" + esc(p.wa) + "</span></a>"
                : "") +
            (soc.length
                ? '<div class="ftsoc">' + soc.map(function (k) {
                    return '<a href="' + esc(safeUrl(p[k])) + '" target="_blank" rel="noopener noreferrer" aria-label="' + k + '">' + svg(k) + "</a>";
                }).join("") + "</div>"
                : "") +
            '<div class="adrow" id="adFooter">' + tools("footer", { id: "footer" }) + "</div>" +
            "</div>" +
            '<div class="ftname">' + esc(p.footerNama === "Almuzal.Store" ? "Almuzal Store" : p.footerNama) + "</div>" +
            "</div>" +
            '<button type="button" class="totop" aria-label="Kembali ke atas">' + svg("up") + "</button>";

        $(".totop", ft).addEventListener("click", function () {
            window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
        });

        updateTop();
    }

    /* Panah naik: muncul saat halaman mentok ke bawah dan banner tidak terlihat. */
    function updateTop() {
        var btn = $(".totop");

        if (!btn) return;

        var atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 6;
        var hero = $(".hero");
        var heroVisible = hero && hero.getBoundingClientRect().bottom > 0;

        btn.classList.toggle("show", atBottom && !heroVisible);
    }

    var topTick = false;

    window.addEventListener("scroll", function () {
        if (!topTick) {
            topTick = true;
            requestAnimationFrame(function () { topTick = false; updateTop(); });
        }
    }, { passive: true });

    window.addEventListener("resize", updateTop);

    function renderNavName() {
        var n = $("#nvName");

        if (n) n.textContent = S.profil.footerNama;
    }


    /* =====================================================
       7. DESKRIPSI PRODUK
       Format sederhana: "## Judul", "- poin", "**tebal**".
       ===================================================== */

    function inline(t) {
        return esc(t).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    }

    function formatDesc(text) {
        var blocks = String(text || "").replace(/\r\n?/g, "\n").split(/\n\s*\n/);
        var html = "";

        blocks.forEach(function (block) {
            var lines = block.split("\n").map(function (l) { return l.replace(/\s+$/, ""); })
                .filter(function (l) { return l.trim() !== ""; });
            var i = 0;

            while (i < lines.length) {
                if (/^##\s+/.test(lines[i])) {
                    html += "<h3>" + inline(lines[i].replace(/^##\s+/, "")) + "</h3>";
                    i++;
                } else if (/^-\s+/.test(lines[i])) {
                    html += "<ul>";

                    while (i < lines.length && /^-\s+/.test(lines[i])) {
                        html += "<li>" + inline(lines[i].replace(/^-\s+/, "")) + "</li>";
                        i++;
                    }

                    html += "</ul>";
                } else {
                    var para = [];

                    while (i < lines.length && !/^##\s+/.test(lines[i]) && !/^-\s+/.test(lines[i])) {
                        para.push(inline(lines[i]));
                        i++;
                    }

                    html += "<p>" + para.join("<br>") + "</p>";
                }
            }
        });

        return html;
    }


    /* =====================================================
       8. RENDER HALAMAN
       ===================================================== */

    function setHeroLogo() {
        var logo = $("#hLogo") || $("#bLogo");

        if (logo && !(PAGE === "brand" && ID)) {
            logo.src = DEF.logoUrl;
            logo.alt = S.profil.nama;
        }
    }

    /* ---------- BERANDA ---------- */

    function renderHome() {
        var p = S.profil;
        var h1 = $("#hNama");

        if (h1) h1.setAttribute("aria-label", p.nama);

        TW.text = p.nama;

        if (TW.fixed) {
            var tw = $("#hNama .tw");

            if (tw) tw.textContent = p.nama;
        }

        setHeroLogo();
        document.title = p.nama;
        $("#adProfil").innerHTML = tools("profil", { id: "profil" });

        /* Brand: semua brand */
        $("#brandRow").innerHTML = S.brand.length
            ? rowHtml(S.brand.map(function (b) { return brandCard(b, false, false); }).join(""))
            : '<p class="kinfo">Belum ada brand.</p>';

        /* Promo: 10 terbaru */
        var promo = newest(S.promo).slice(0, 10);

        $("#promoRow").innerHTML = promo.length
            ? rowHtml(promo.map(function (x) { return prodCard(x, true, false, false); }).join(""))
            : '<p class="kinfo">Belum ada promo.</p>';

        /* Termurah: semua produk semua brand digabung (tanpa promo), diurutkan dari
           harga termurah ke mahal, ambil 10. Harga = yang terbesar antara Shopee dan TikTok. */
        var murah = S.produk
            .filter(function (x) { return hargaMax(x) > 0; })
            .sort(function (a, b) {
                return hargaMax(a) - hargaMax(b) || String(a.nama).localeCompare(String(b.nama));
            })
            .slice(0, 10);

        $("#termurahGrid").innerHTML = murah.length
            ? murah.map(function (x) { return prodCard(x, false, false, true); }).join("")
            : emptyMsg("Belum ada produk berharga.");

        /* Explore: 3 komunitas + 1 jualan (terbaru) */
        var ex = newest(S.explore);
        var kom = ex.filter(function (x) { return x.kategori !== "jualan"; }).slice(0, 3);
        var jual = ex.filter(function (x) { return x.kategori === "jualan"; }).slice(0, 1);
        var pick = kom.concat(jual);

        $("#exploreRow").innerHTML = pick.length
            ? rowHtml(pick.map(function (x) { return exploreCard(x, false, false); }).join(""))
            : '<p class="kinfo">Belum ada data.</p>';

        bindRows();
        markClamp();
    }

    /* ---------- HALAMAN BRAND ---------- */

    function renderBrand() {
        var heroIn = $("#heroIn");
        var imgBox = $("#bImgBox");
        var logo = $("#bLogo");

        if (!ID) {
            setText("bKicker", "Jelajahi");
            setText("bNama", "Semua Brand");
            setText("bDesc", "Temukan koleksi dari brand pilihan.");
            heroIn.classList.add("solo");
            imgBox.classList.add("pc-only");
            imgBox.classList.remove("round");
            setHeroLogo();
            $("#adBrandHero").innerHTML = "";
            $("#semuaBrand").hidden = false;
            $("#isiBrand").hidden = true;
            $("#adBrand").innerHTML = addBtn("brand");
            $("#brandGrid").innerHTML = S.brand.length
                ? S.brand.map(function (b) { return brandCard(b, true, true); }).join("")
                : emptyMsg("Belum ada brand.");
            document.title = "Brand - " + S.profil.footerNama;

            return;
        }

        var b = find(S.brand, ID);

        $("#semuaBrand").hidden = true;
        $("#backLink").setAttribute("href", "brand.html");

        if (!b) {
            setText("bKicker", "Brand");
            setText("bNama", "Brand tidak ditemukan");
            setText("bDesc", "Brand ini tidak ada atau sudah dihapus.");
            imgBox.hidden = true;
            $("#isiBrand").hidden = true;
            $("#adBrandHero").innerHTML = "";

            return;
        }

        setText("bKicker", "Selamat Datang di");
        setText("bNama", b.nama);
        setText("bDesc", b.deskripsi);

        heroIn.classList.remove("solo");
        imgBox.hidden = false;
        imgBox.classList.remove("pc-only");
        imgBox.classList.add("round");
        logo.src = safeUrl(b.logoUrl);
        logo.alt = "Logo " + b.nama;

        document.title = b.nama + " - " + S.profil.footerNama;

        $("#adBrandHero").innerHTML = tools("brand", b);
        $("#isiBrand").hidden = false;
        setText("bJudul", "Produk " + b.nama);
        $("#adProduk").innerHTML = addBtn("produk");

        var prods = newest(S.produk.filter(function (p) { return String(p.brandId) === String(b.id); }));

        $("#prodGrid").innerHTML = prods.length
            ? prods.map(function (p) { return prodCard(p, false, true, true); }).join("")
            : emptyMsg("Belum ada produk di brand ini.");
    }

    /* ---------- HALAMAN PROMO ---------- */

    function renderPromo() {
        setHeroLogo();
        document.title = "Promo - " + S.profil.footerNama;
        $("#adPromo").innerHTML = addBtn("promo");

        var list = newest(S.promo);

        $("#promoGrid").innerHTML = list.length
            ? list.map(function (x) { return prodCard(x, true, true, true); }).join("")
            : emptyMsg("Belum ada promo.");
    }

    /* ---------- HALAMAN EXPLORE ---------- */

    function renderExplore() {
        setHeroLogo();
        document.title = "Explore - " + S.profil.footerNama;

        var list = newest(S.explore);

        [["komunitas", "Komunitas"], ["jualan", "Jualan"]].forEach(function (k) {
            var items = list.filter(function (x) {
                return (x.kategori === "jualan" ? "jualan" : "komunitas") === k[0];
            });

            $("#ad" + k[1]).innerHTML = addBtn("explore", k[0]);
            $("#" + k[0] + "Grid").innerHTML = items.length
                ? items.map(function (x) { return exploreCard(x, true, true); }).join("")
                : emptyMsg("Belum ada data.");
        });

        markClamp();
    }

    /* ---------- HALAMAN BELI ---------- */

    function buyCol(label, url, price, awal) {
        var u = safeUrl(url);

        if (!u) return "";

        return '<div class="bx"><a class="buy" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' +
            label + "</a>" + (num(price) ? '<div class="bp">' + rupiah(num(price)) + (num(awal) > num(price) ? " <s>" + rupiah(awal) + "</s>" : "") + "</div>" : "") + "</div>";
    }

    function renderProduk() {
        var root = $("#pdRoot");
        var isPromo = SRC === "promo";
        var p = find(isPromo ? S.promo : S.produk, ID);
        var back = $("#backLink");

        if (back) {
            var br0 = p && !isPromo ? find(S.brand, p.brandId) : null;

            back.setAttribute(
                "href",
                isPromo ? "index.html#promo" : (br0 ? "brand.html?id=" + encodeURIComponent(br0.id) : "brand.html")
            );
        }

        if (!p) {
            root.innerHTML = '<p class="kinfo">Produk tidak ditemukan atau sudah dihapus.</p>';
            return;
        }

        var fotos = (p.foto || []).map(function (f) { return safeUrl(f.url); }).filter(Boolean);
        var multi = fotos.length > 1;
        var pr = hargaMax(p);

        var gallery = fotos.length
            ? '<div class="gallery"><div class="mainimg">' +
                '<img id="mainProductImage" src="' + esc(fotos[0]) + '" alt="Foto produk">' +
                (multi
                    ? '<button type="button" class="gallery-main-arrow prev" id="gPrev" aria-label="Foto sebelumnya">&#10094;</button>' +
                      '<button type="button" class="gallery-main-arrow next" id="gNext" aria-label="Foto berikutnya">&#10095;</button>'
                    : "") +
                "</div>" +
                (multi
                    ? '<div class="thumbs-wrap">' +
                      '<button type="button" class="thumb-arrow" id="tPrev" aria-label="Geser thumbnail ke kiri">&#10094;</button>' +
                      '<div class="thumbs" id="productThumbs">' +
                      fotos.map(function (u, i) {
                          return '<img src="' + esc(u) + '" alt="Foto produk ' + (i + 1) + '"' + (i === 0 ? ' class="active"' : "") + ">";
                      }).join("") +
                      "</div>" +
                      '<button type="button" class="thumb-arrow" id="tNext" aria-label="Geser thumbnail ke kanan">&#10095;</button></div>'
                    : "") +
                "</div>"
            : '<div class="gallery"><div class="mainimg"><div class="imgph">Belum ada foto</div></div></div>';

        var buys = buyCol("Beli di Shopee", p.linkShopee, p.hargaShopee, p.hargaAwalShopee) +
            buyCol("Beli di TikTok", p.linkTiktok, p.hargaTiktok, p.hargaAwalTiktok);

        root.innerHTML =
            '<section class="pd">' + gallery +
            '<div class="info">' +
            (pr ? '<div class="price"><span class="rp">' + rupiah(pr) + "</span>" + persen(p) + SHARE_BTN + "</div>" : "") +
            '<h1 id="productTitle">' + esc(p.nama) + "</h1>" +
            (buys
                ? '<div class="buys">' + buys + "</div>"
                : '<p class="kinfo">Produk ini belum tersedia untuk dibeli.</p>') +
            '<div class="adrow" id="adProdukDetail">' + tools(isPromo ? "promo" : "produk", p) + "</div>" +
            "</div></section>" +
            '<section class="desc"><h2>Deskripsi Produk</h2><div id="descText">' + formatDesc(p.deskripsi) + "</div></section>";

        document.title = p.nama + " | " + S.profil.footerNama;

        bindGallery();
        tambahanProduk(fotos);
    }

    /* ---------- GALERI FOTO PRODUK (sama seperti V1) ---------- */

    function bindGallery() {
        var mainImage = $("#mainProductImage");
        var thumbs = $("#productThumbs");

        if (!mainImage || !thumbs) return;

        var currentIndex = 0;
        var thumbnailImages = function () { return [].slice.call(thumbs.querySelectorAll("img")); };

        function changeProductImage(element) {
            if (!element) return;

            var images = thumbnailImages();
            var index = images.indexOf(element);

            if (index < 0) return;

            currentIndex = index;
            mainImage.src = element.src;
            mainImage.alt = element.alt || "Foto produk";

            images.forEach(function (img, i) { img.classList.toggle("active", i === currentIndex); });
        }

        function moveProductImage(direction) {
            var images = thumbnailImages();

            if (!images.length) return;

            currentIndex = (currentIndex + direction + images.length) % images.length;
            changeProductImage(images[currentIndex]);

            var active = images[currentIndex];

            if (active) {
                thumbs.scrollTo({
                    left: active.offsetLeft - thumbs.clientWidth / 2 + active.clientWidth / 2,
                    behavior: reduce ? "auto" : "smooth"
                });
            }
        }

        thumbnailImages().forEach(function (img) {
            img.addEventListener("mouseenter", function () { changeProductImage(img); });
            img.addEventListener("click", function () { changeProductImage(img); });
        });

        var on = function (id, fn) {
            var el = document.getElementById(id);

            if (el) el.addEventListener("click", fn);
        };

        on("gPrev", function () { moveProductImage(-1); });
        on("gNext", function () { moveProductImage(1); });
        on("tPrev", function () { thumbs.scrollBy({ left: -180, behavior: reduce ? "auto" : "smooth" }); });
        on("tNext", function () { thumbs.scrollBy({ left: 180, behavior: reduce ? "auto" : "smooth" }); });

        var first = thumbnailImages()[0];

        if (first) changeProductImage(first);
    }

    /* ---------- TAMBAHAN: persen, bagikan, zoom, panah, kerangka muat ---------- */
    function persen(p) {
        var h = hargaMax(p), awal = 0;
        if (num(p.hargaShopee) === h) awal = num(p.hargaAwalShopee);
        if (num(p.hargaTiktok) === h) awal = Math.max(awal, num(p.hargaAwalTiktok));
        return awal > h ? '<span class="pc">' + Math.max(1, Math.round((awal - h) / awal * 100)) + "%</span>" : "";
    }

    var LINK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1M14 11a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1"/></svg>';
    var SHARE_BTN = '<button type="button" class="share" aria-label="Bagikan"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/></svg></button>';

    function layer(cls, html) {
        var d = document.createElement("div");
        d.className = cls;
        d.innerHTML = html;
        d.addEventListener("click", function (e) { if (e.target === d || e.target.closest(".x")) d.remove(); });
        document.body.appendChild(d);
        return d;
    }

    function salin() {
        var u = window.location.href;
        if (navigator.clipboard) navigator.clipboard.writeText(u).catch(function () { window.prompt("Salin tautan:", u); });
        else window.prompt("Salin tautan:", u);
    }

    function bagikan() {
        var u = encodeURIComponent(window.location.href), t = encodeURIComponent(document.title);
        var list = [["salin", "Salin tautan", ""], ["whatsapp", "WhatsApp", "https://wa.me/?text=" + t + "%20" + u],
            ["instagram", "Instagram", "https://www.instagram.com/"], ["facebook", "Facebook", "https://www.facebook.com/sharer/sharer.php?u=" + u],
            ["telegram", "Telegram", "https://t.me/share/url?url=" + u + "&text=" + t]];
        var d = layer("sheet", '<div><b>Bagikan</b><button type="button" class="x">&times;</button><nav>' + list.map(function (x) {
            return '<a data-k="' + x[0] + '" href="' + (x[2] || "#") + '" target="_blank" rel="noopener">' + (x[2] ? svg(x[0]) : LINK) + "<span>" + x[1] + "</span></a>";
        }).join("") + "</nav><p></p></div>");
        d.querySelector("nav").addEventListener("click", function (e) {
            var a = e.target.closest("a");
            if (!a) return;
            if (a.dataset.k === "salin" || a.dataset.k === "instagram") {
                salin();
                d.querySelector("p").textContent = a.dataset.k === "salin" ? "Tautan disalin." : "Tautan disalin, tempel di Instagram.";
            }
            if (a.dataset.k === "salin") e.preventDefault();
        });
    }

    function zoom(fotos, i) {
        var d = layer("lb", '<img alt=""><button type="button" class="x">&times;</button><button type="button" class="p">&#10094;</button>' +
            '<button type="button" class="n">&#10095;</button><div><button type="button" class="m">&minus;</button><button type="button" class="t">+</button></div>');
        var img = d.querySelector("img"), s = 1, x = 0, y = 0, pts = {}, jarak = 0, last = 0;
        function draw() {
            s = Math.min(4, Math.max(1, s));
            if (s === 1) x = y = 0;
            img.style.transform = "translate(" + x + "px," + y + "px) scale(" + s + ")";
        }
        function show(k) {
            i = Math.max(0, Math.min(fotos.length - 1, k));
            img.src = fotos[i];
            d.querySelector(".p").hidden = i === 0;
            d.querySelector(".n").hidden = i === fotos.length - 1;
            s = 1; draw();
        }
        d.querySelector(".p").onclick = function () { show(i - 1); };
        d.querySelector(".n").onclick = function () { show(i + 1); };
        d.querySelector(".m").onclick = function () { s -= 0.5; draw(); };
        d.querySelector(".t").onclick = function () { s += 0.5; draw(); };
        d.addEventListener("wheel", function (e) { e.preventDefault(); s += e.deltaY < 0 ? 0.25 : -0.25; draw(); }, { passive: false });
        img.addEventListener("pointerdown", function (e) {
            e.preventDefault();
            img.setPointerCapture(e.pointerId);
            pts[e.pointerId] = e;
            jarak = 0;
            if (Date.now() - last < 300) { s = s > 1 ? 1 : 2.5; draw(); }
            last = Date.now();
        });
        img.addEventListener("pointermove", function (e) {
            var o = pts[e.pointerId];
            if (!o) return;
            pts[e.pointerId] = e;
            var v = Object.keys(pts).map(function (k) { return pts[k]; });
            if (v.length > 1) {
                var j = Math.hypot(v[0].clientX - v[1].clientX, v[0].clientY - v[1].clientY);
                if (jarak) s *= j / jarak;
                jarak = j;
            } else if (s > 1) { x += e.clientX - o.clientX; y += e.clientY - o.clientY; }
            draw();
        });
        img.onpointerup = img.onpointercancel = function (e) { delete pts[e.pointerId]; jarak = 0; };
        show(i);
    }

    function tambahanProduk(fotos) {
        var sh = $(".share"), main = $("#mainProductImage"), th = $("#productThumbs");
        if (sh) sh.onclick = bagikan;
        if (!main) return;
        var lihat = function (id, ya) { var el = document.getElementById(id); if (el) el.style.visibility = ya ? "" : "hidden"; };
        var sync = function () {
            var i = fotos.indexOf(main.getAttribute("src"));
            lihat("gPrev", i > 0);
            lihat("gNext", i < fotos.length - 1);
            if (th) {
                lihat("tPrev", th.scrollLeft > 4);
                lihat("tNext", th.scrollLeft + th.clientWidth < th.scrollWidth - 4);
            }
        };
        main.onclick = function () { zoom(fotos, Math.max(0, fotos.indexOf(main.getAttribute("src")))); };
        new MutationObserver(sync).observe(main, { attributes: true, attributeFilter: ["src"] });
        if (th) { th.addEventListener("scroll", sync); th.addEventListener("load", sync, true); }
        sync();
    }

    [].forEach.call(document.querySelectorAll(".kinfo"), function (el) {
        if (el.textContent.indexOf("Memuat") !== 0) return;
        el.className = "skel empty";
        el.innerHTML = "<i></i><i></i>";
    });

    /* ---------- RENDER UTAMA ---------- */

    function renderAll() {
        renderNavName();
        renderFooter();

        if (PAGE === "home") renderHome();
        else if (PAGE === "brand") renderBrand();
        else if (PAGE === "promo") renderPromo();
        else if (PAGE === "explore") renderExplore();
        else if (PAGE === "produk") renderProduk();

        if (PAGE === "home") typer($("h1.type"));

        reveal();

        if (firstRender) {
            firstRender = false;

            if (window.location.hash && HOME) {
                var target = document.getElementById(window.location.hash.slice(1));

                if (target) target.scrollIntoView();
            }
        }

        if (HOME) spy();

        updateTop();

        if (AD && AD.after) AD.after();
    }

    window.AMZAI = {
        state: S, cfg: CFG, api: API, page: PAGE, id: ID,
        esc: esc, safeUrl: safeUrl, rupiah: rupiah, find: find, refresh: refresh
    };

    if (AD && AD.init) AD.init(window.AMZAI);

    reveal();
    renderNavName();
    renderFooter();

    if (PAGE === "brand" && ID) {
        setText("bNama", "\u00a0");
        setText("bKicker", "");
        setText("bDesc", "");
    }

    var cached = null;

    try { cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null"); } catch (e) { cached = null; }

    if (cached && cached.ok) {
        apply(cached);
        renderAll();
    } else if (HOME) {
        typer($("h1.type"));
    }

    fetchData()
        .then(function (d) {
            apply(d);
            renderAll();
        })
        .catch(function (err) {
            if (cached && cached.ok) return;

            var msg = String(err && err.message) === "API belum diisi"
                ? "Tautan Web App belum diisi di config.js."
                : "Data gagal dimuat. Coba muat ulang halaman.";

            var set = function (sel, html) { var el = $(sel); if (el) el.innerHTML = html; };

            if (PAGE === "home") {
                ["#brandRow", "#promoRow", "#exploreRow"].forEach(function (s) { set(s, '<p class="kinfo">' + msg + "</p>"); });
            } else if (PAGE === "brand") {
                setText("bNama", ID ? "Brand" : "Semua Brand");
                set("#brandGrid", emptyMsg(msg));
            } else if (PAGE === "promo") {
                set("#promoGrid", emptyMsg(msg));
            } else if (PAGE === "explore") {
                set("#komunitasGrid", emptyMsg(msg));
                set("#jualanGrid", emptyMsg(msg));
            } else if (PAGE === "produk") {
                set("#pdRoot", '<p class="kinfo">' + msg + "</p>");
            }
        });


    /* =====================================================
       9. TRANSISI PINDAH HALAMAN
       ===================================================== */

    document.addEventListener("click", function (event) {
        var a = event.target.closest("a");

        if (!a) return;

        if (a.target === "_blank" || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

        var href = a.getAttribute("href");

        if (!href) return;
        if (href.charAt(0) === "#" || /^(https?:|mailto:|tel:|javascript:)/i.test(href)) return;
        if (href.split("#")[0] === "index.html" && HOME) return;
        if (a.hasAttribute("download")) return;

        event.preventDefault();

        if (reduce) {
            window.location.href = a.href;
            return;
        }

        B.classList.add("leaving");
        setTimeout(function () { window.location.href = a.href; }, 220);
    });

    window.addEventListener("pageshow", function (event) {
        if (event.persisted) B.classList.remove("leaving");
    });


    /* =====================================================
       10. KOMENTAR
       ===================================================== */

    if (PAGE === "komentar") {
        var rating = 0;
        var fotoData = "";

        var starsBox = $("#kStars");
        var msg = $("#kMsg");
        var btn = $("#kKirim");
        var list = $("#kList");
        var ready = API.indexOf("http") === 0;
        var paint = function () {};

        if (starsBox) {
            starsBox.innerHTML = [1, 2, 3, 4, 5].map(function (v) {
                return '<button type="button" data-v="' + v + '" aria-label="' + v + ' bintang">&#9733;</button>';
            }).join("");

            paint = function (value) {
                [].forEach.call(starsBox.children, function (b) {
                    b.classList.toggle("on", Number(b.dataset.v) <= value);
                });
            };

            starsBox.addEventListener("click", function (e) {
                var b = e.target.closest("button");

                if (!b) return;

                rating = Number(b.dataset.v);
                paint(rating);
            });
        }

        var fotoInput = $("#kFoto");

        if (fotoInput) {
            fotoInput.addEventListener("change", function (e) {
                var file = e.target.files[0];

                if (!file) return;

                if (!file.type.startsWith("image/")) {
                    if (msg) msg.textContent = "File harus berupa gambar.";

                    fotoInput.value = "";
                    return;
                }

                var reader = new FileReader();

                reader.onload = function () {
                    var image = new Image();

                    image.onload = function () {
                        var canvas = document.createElement("canvas");
                        var size = 96;
                        var crop = Math.min(image.width, image.height);

                        canvas.width = size;
                        canvas.height = size;

                        var ctx = canvas.getContext("2d");

                        ctx.fillStyle = "#fff";
                        ctx.fillRect(0, 0, size, size);
                        ctx.drawImage(image, (image.width - crop) / 2, (image.height - crop) / 2, crop, crop, 0, 0, size, size);

                        fotoData = canvas.toDataURL("image/jpeg", 0.7);

                        var preview = $("#kPrev");

                        if (preview) {
                            preview.src = fotoData;
                            preview.hidden = false;
                        }
                    };

                    image.src = reader.result;
                };

                reader.readAsDataURL(file);
            });
        }

        var avatar = function (c) {
            return /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(c.foto || "")
                ? '<img class="av" src="' + c.foto + '" alt="">'
                : '<span class="av">' + esc(String(c.nama || "?").charAt(0).toUpperCase()) + "</span>";
        };

        var when = function (v) {
            var d = new Date(v);

            return isNaN(d) ? "" : d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
        };

        var load = function () {
            if (!list) return;

            if (!ready) {
                list.innerHTML = '<p class="kinfo">Tautan Web App belum diisi di config.js.</p>';
                return;
            }

            fetch(API + "?action=komentar&_=" + Date.now())
                .then(function (r) {
                    if (!r.ok) throw new Error("x");

                    return r.json();
                })
                .then(function (res) {
                    var rows = res && res.komentar;

                    if (!res || !res.ok || !Array.isArray(rows)) throw new Error("x");

                    var total = $("#kTotal");

                    if (total) total.textContent = "(" + rows.length + ")";

                    list.innerHTML = rows.length
                        ? rows.map(function (c) {
                            var stars = Math.max(0, Math.min(5, parseInt(c.bintang, 10) || 0));

                            return '<div class="kitem">' + avatar(c) + "<div><b>" + esc(c.nama) +
                                "<small>" + when(c.waktu) + "</small></b>" +
                                '<span class="st">' + "&#9733;".repeat(stars) + "&#9734;".repeat(5 - stars) + "</span>" +
                                "<p>" + esc(c.komentar) + "</p></div></div>";
                        }).join("")
                        : '<p class="kinfo">Belum ada komentar. Jadilah yang pertama.</p>';
                })
                .catch(function () {
                    list.innerHTML = '<p class="kinfo">Komentar gagal dimuat.</p>';
                });
        };

        if (btn) {
            btn.addEventListener("click", function () {
                var namaEl = $("#kNama");
                var isiEl = $("#kIsi");
                var nama = namaEl ? namaEl.value.trim() : "";
                var isi = isiEl ? isiEl.value.trim() : "";

                if (!ready) {
                    if (msg) msg.textContent = "Tautan Web App belum diisi di config.js.";
                    return;
                }

                if (!nama || !isi) {
                    if (msg) msg.textContent = "Nama dan komentar wajib diisi.";
                    return;
                }

                if (!rating) {
                    if (msg) msg.textContent = "Pilih rating bintang dulu.";
                    return;
                }

                btn.disabled = true;

                if (msg) msg.textContent = "Mengirim...";

                fetch(API, {
                    method: "POST",
                    body: JSON.stringify({ action: "komentar", nama: nama, komentar: isi, foto: fotoData, bintang: rating })
                })
                    .then(function (r) {
                        if (!r.ok) throw new Error("Gagal mengirim");

                        return r.json();
                    })
                    .then(function (result) {
                        if (!result.ok) throw new Error(result.error || "Komentar tidak tersimpan");

                        if (namaEl) namaEl.value = "";
                        if (isiEl) isiEl.value = "";
                        if (fotoInput) fotoInput.value = "";

                        var preview = $("#kPrev");

                        if (preview) preview.hidden = true;

                        fotoData = "";
                        rating = 0;
                        paint(0);

                        if (msg) msg.textContent = "Terkirim. Terima kasih!";

                        load();
                    })
                    .catch(function (err) {
                        if (msg) {
                            msg.textContent = err && err.message && err.message !== "Gagal mengirim"
                                ? err.message
                                : "Gagal mengirim, coba lagi.";
                        }
                    })
                    .then(function () { btn.disabled = false; });
            });
        }

        load();
    }

})();
