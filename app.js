/* ProjectHub — contact / quote page logic
   Edit CONFIG to change prices, contacts or the inbox that receives requests. */

const CONFIG = {
  businessName: "ProjectHub",
  // Requests are delivered by FormSubmit (https://formsubmit.co). The first ever
  // submission triggers a one-time "Activate Form" email to this inbox.
  inboxEmail: "kalavakurihemcharan@gmail.com",
  adminPhone: "9100163387", // 10-digit Indian mobile, no country code
  currency: "₹",
  domains: [
    { id: "ai", name: "Artificial Intelligence", short: "AI", price: 2800, icon: "i-ai" },
    { id: "ml", name: "Machine Learning", short: "ML", price: 2000, icon: "i-ml" },
    { id: "dl", name: "Deep Learning", short: "DL", price: 2800, icon: "i-dl" },
    { id: "cyber", name: "Cyber Security", short: "Cyber", price: 2800, icon: "i-shield" },
    { id: "web", name: "Full-stack Web Development", short: "Full-stack", price: 2000, icon: "i-code" },
    { id: "hardware", name: "Hardware", short: "Hardware", price: null, icon: "i-cpu" }, // priced on components
  ],
  addons: [
    { id: "ieee", name: "IEEE paper", desc: "Paper in IEEE format", price: 800, icon: "i-award" },
    { id: "report", name: "Report", desc: "Full project report", price: 500, icon: "i-report" },
    { id: "ppt", name: "PPT", desc: "Presentation slides", price: 200, icon: "i-slides" },
  ],
};

(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const money = (n) => CONFIG.currency + Number(n).toLocaleString("en-IN");
  const adminDisplay = CONFIG.adminPhone.replace(/^(\d{5})(\d{5})$/, "$1 $2");
  const adminTel = "tel:+91" + CONFIG.adminPhone;
  const waLink = (text) => `https://wa.me/91${CONFIG.adminPhone}?text=${encodeURIComponent(text)}`;
  const endpoint = `https://formsubmit.co/ajax/${encodeURIComponent(CONFIG.inboxEmail)}`;

  const form = $("#orderForm");
  const els = {
    domainGrid: $("#domainGrid"),
    addonGrid: $("#addonGrid"),
    step5Title: $("#step5Title"),
    quoteEmpty: $("#quoteEmpty"),
    quoteLines: $("#quoteLines"),
    hardwareNote: $("#hardwareNote"),
    totalLabel: $("#totalLabel"),
    totalValue: $("#totalValue"),
    miniTotal: $("#miniTotal"),
    miniTotalValue: $("#miniTotalValue"),
    miniTotalBtn: $("#miniTotalBtn"),
    submitBtn: $("#submitBtn"),
    formError: $("#formError"),
    orderView: $("#orderView"),
    intro: $(".intro"),
    successView: $("#successView"),
    successSummary: $("#successSummary"),
    quoteCard: $(".quote__card"),
  };

  /* ---------- Build option tiles from CONFIG ---------- */
  function tile({ type, name, value, icon, label, sub, priceHtml }) {
    return `
      <label class="choice choice--tile${type === "checkbox" ? " choice--check" : ""}">
        <input type="${type}" name="${name}" value="${value}" />
        <span class="choice__icon" aria-hidden="true"><svg class="icon"><use href="#${icon}"/></svg></span>
        <span class="choice__text">
          <span class="choice__label">${label}</span>
          ${sub ? `<span class="choice__desc">${sub}</span>` : ""}
          ${priceHtml}
        </span>
        <span class="choice__tick" aria-hidden="true"><svg class="icon"><use href="#i-check"/></svg></span>
      </label>`;
  }

  els.domainGrid.innerHTML = CONFIG.domains
    .map((d) =>
      tile({
        type: "radio",
        name: "domain",
        value: d.id,
        icon: d.icon,
        label: d.name,
        priceHtml:
          d.price == null
            ? `<span class="choice__price choice__price--soft">Based on components</span>`
            : `<span class="choice__price">${money(d.price)}</span>`,
      })
    )
    .join("");

  els.addonGrid.innerHTML = CONFIG.addons
    .map((a) =>
      tile({
        type: "checkbox",
        name: "addons",
        value: a.id,
        icon: a.icon,
        label: a.name,
        sub: a.desc,
        priceHtml: `<span class="choice__price">+ ${money(a.price)}</span>`,
      })
    )
    .join("");

  /* ---------- Static contact wiring ---------- */
  $$("[data-admin-tel]").forEach((a) => (a.href = adminTel));
  $$("[data-admin-display]").forEach((s) => (s.textContent = adminDisplay));
  $$("[data-brand]").forEach((s) => (s.textContent = CONFIG.businessName));
  $("#year").textContent = new Date().getFullYear();

  /* ---------- Reading state ---------- */
  function normalizePhone(raw) {
    let d = String(raw || "").replace(/\D/g, "");
    if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
    else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
    return d;
  }
  const isValidPhone = (raw) => /^[6-9]\d{9}$/.test(normalizePhone(raw));
  const isValidEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

  function getState() {
    const fd = new FormData(form);
    const kind = fd.get("kind");
    const domain = CONFIG.domains.find((d) => d.id === fd.get("domain")) || null;
    const addonIds = fd.getAll("addons");
    const addons = CONFIG.addons.filter((a) => addonIds.includes(a.id));
    const domainPrice = domain && domain.price != null ? domain.price : 0;
    const addonsTotal = addons.reduce((s, a) => s + a.price, 0);
    return {
      name: String(fd.get("name") || "").trim(),
      phoneRaw: String(fd.get("phone") || "").trim(),
      phone: normalizePhone(fd.get("phone")),
      email: String(fd.get("email") || "").trim(),
      kind, // "custom" | "existing" | null
      level: fd.get("level"),
      domain,
      title: String(fd.get("title") || "").trim(),
      notes: String((kind === "existing" ? fd.get("notesExisting") : fd.get("notes")) || "").trim(),
      addons,
      domainPrice,
      addonsTotal,
      total: domainPrice + addonsTotal,
      isHardware: !!domain && domain.price == null,
      honey: String(fd.get("_honey") || ""),
    };
  }

  const kindLabel = (k) => (k === "custom" ? "Customised project" : k === "existing" ? "Existing project" : "");
  const kindShort = (k) => (k === "custom" ? "Customised" : k === "existing" ? "Existing" : "");

  /* ---------- Rendering ---------- */
  let lastTotal = 0;

  function render() {
    const s = getState();

    // Step 5 switches between "project title" and "talk to the team"
    $$("[data-show-for]").forEach((el) => (el.hidden = el.dataset.showFor !== (s.kind || "none")));
    els.step5Title.textContent = s.kind === "existing" ? "Talk to our team" : "Project title";
    const titleInput = $("#title");
    titleInput.required = s.kind === "custom";

    // Step completion markers on the rail
    const done = {
      details: !!s.name && isValidPhone(s.phoneRaw) && (!s.email || isValidEmail(s.email)),
      kind: !!s.kind,
      level: !!s.level,
      domain: !!s.domain,
      title: s.kind === "custom" ? !!s.title : s.kind === "existing",
      addons: s.addons.length > 0,
    };
    $$(".step").forEach((li) => li.classList.toggle("is-complete", !!done[li.dataset.step]));

    // Quote meta
    setMeta("kind", kindShort(s.kind));
    setMeta("level", s.level || "");

    // Line items
    const lines = [];
    if (s.domain) {
      lines.push(
        s.isHardware
          ? `<li><span class="line__name">${s.domain.name}</span><span class="line__amt line__amt--soft">On components</span></li>`
          : `<li><span class="line__name">${s.domain.name}</span><span class="line__amt">${money(s.domain.price)}</span></li>`
      );
    }
    s.addons.forEach((a) =>
      lines.push(`<li><span class="line__name">${a.name} <small>Add-on</small></span><span class="line__amt">${money(a.price)}</span></li>`)
    );
    els.quoteLines.innerHTML = lines.join("");
    els.quoteEmpty.hidden = lines.length > 0;
    els.quoteEmpty.textContent = s.addons.length && !s.domain ? "" : "Pick a domain to see your price.";
    els.hardwareNote.hidden = !s.isHardware;

    // Total
    let sub = "";
    if (s.isHardware) sub = "+ components, confirmed by our team";
    else if (s.kind === "existing" && s.domain) sub = "Estimate. Team confirms the project";
    els.totalLabel.innerHTML = `${s.isHardware ? "Total so far" : "Total"}${sub ? `<small>${sub}</small>` : ""}`;
    const totalText = money(s.total);
    els.totalValue.textContent = totalText;
    els.totalValue.value = totalText;
    els.miniTotalValue.textContent = s.isHardware ? `${totalText} + parts` : totalText;
    if (s.total !== lastTotal) {
      els.totalValue.classList.remove("is-bump");
      void els.totalValue.offsetWidth; // restart animation
      els.totalValue.classList.add("is-bump");
      lastTotal = s.total;
    }

    // WhatsApp shortcuts carry what the student picked so far
    const who = s.name ? ` My name is ${s.name}.` : "";
    const what = [s.level && `${s.level.toLowerCase()} project`, s.domain && `in ${s.domain.name}`].filter(Boolean).join(" ");
    $$('[data-whatsapp="existing"]').forEach(
      (a) => (a.href = waLink(`Hi ${CONFIG.businessName}, I'd like to buy an existing ${what || "project"}. Which ones are available?${who}`))
    );
    $$('[data-whatsapp="discount"]').forEach(
      (a) =>
        (a.href = waLink(
          `Hi ${CONFIG.businessName}, I'm interested in a ${what || "project"}${s.total ? ` (quote ${money(s.total)})` : ""}. Is there any discount available?${who}`
        ))
    );

    updateMiniTotal(s);
    return s;
  }

  function setMeta(key, value) {
    const dd = $(`[data-meta="${key}"]`);
    dd.textContent = value || "Not chosen";
    dd.classList.toggle("is-empty", !value);
  }

  /* ---------- Mobile running total ---------- */
  let quoteInView = false;
  function updateMiniTotal(s = getState()) {
    const show = (!!s.domain || s.addons.length > 0) && !quoteInView && !els.orderView.hidden;
    els.miniTotal.classList.toggle("is-visible", show);
    els.miniTotalBtn.tabIndex = show ? 0 : -1;
    els.miniTotal.setAttribute("aria-hidden", String(!show));
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      ([entry]) => {
        quoteInView = entry.isIntersecting;
        updateMiniTotal();
      },
      { threshold: 0.15 }
    ).observe(els.quoteCard);
  }
  els.miniTotalBtn.addEventListener("click", () => {
    els.quoteCard.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => els.submitBtn.focus({ preventScroll: true }), 400);
  });

  /* ---------- Validation ---------- */
  const MESSAGES = {
    name: "Enter your name so we know who to contact.",
    phone: "Enter a valid 10-digit mobile number, like 98765 43210.",
    email: "This email looks incomplete. Fix it or leave it blank.",
    kind: "Choose a customised project or an existing one.",
    level: "Choose major or minor project.",
    domain: "Choose the domain for your project.",
    title: "Add a project title. A rough working title is fine.",
  };

  function checkField(key, s) {
    switch (key) {
      case "name": return s.name.length >= 2;
      case "phone": return isValidPhone(s.phoneRaw);
      case "email": return !s.email || isValidEmail(s.email);
      case "kind": return !!s.kind;
      case "level": return !!s.level;
      case "domain": return !!s.domain;
      case "title": return s.kind !== "custom" || s.title.length >= 3;
      default: return true;
    }
  }

  function showError(key, message) {
    const err = document.getElementById(`${key}-error`);
    const wrap = form.querySelector(`[data-field="${key}"]`);
    const step = wrap && wrap.closest(".step");
    if (err) {
      err.textContent = message || "";
      err.classList.toggle("is-visible", !!message);
    }
    if (wrap && wrap.classList.contains("field")) wrap.classList.toggle("is-invalid", !!message);
    const input = document.getElementById(key);
    if (input) input.setAttribute("aria-invalid", message ? "true" : "false");
    if (step) step.classList.toggle("has-error", !!step.querySelector(".field__error.is-visible"));
  }

  function validateField(key, s = getState()) {
    const ok = checkField(key, s);
    showError(key, ok ? "" : MESSAGES[key]);
    return ok;
  }

  const ORDER = ["name", "phone", "email", "kind", "level", "domain", "title"];
  function validateAll() {
    const s = getState();
    const bad = ORDER.filter((k) => !validateField(k, s));
    return { s, bad };
  }

  const touched = new Set();
  let submitted = false;

  // Text fields: validate on blur once touched, clear errors live as they're fixed
  ["name", "phone", "email", "title"].forEach((key) => {
    const input = document.getElementById(key);
    input.addEventListener("blur", () => {
      if (input.value.trim() || submitted) {
        touched.add(key);
        validateField(key);
      }
      if (key === "phone" && isValidPhone(input.value)) {
        input.value = normalizePhone(input.value).replace(/^(\d{5})(\d{5})$/, "$1 $2");
      }
    });
    input.addEventListener("input", () => {
      if (touched.has(key) || submitted) {
        const s = getState();
        if (checkField(key, s)) showError(key, "");
      }
    });
  });

  // Keep phone to digits/spaces/+ only
  $("#phone").addEventListener("input", (e) => {
    const v = e.target.value;
    const clean = v.replace(/[^\d+\s-]/g, "");
    if (clean !== v) e.target.value = clean;
  });

  form.addEventListener("change", (e) => {
    const name = e.target.name;
    if (["kind", "level", "domain"].includes(name)) showError(name, "");
    if (name === "kind" && submitted) validateField("title");
    render();
    els.formError.hidden = true;
  });
  form.addEventListener("input", () => render());

  /* ---------- Submit ---------- */
  function setLoading(on) {
    els.submitBtn.disabled = on;
    els.submitBtn.classList.toggle("is-loading", on);
    $(".btn__label", els.submitBtn).textContent = on ? "Sending…" : "Send my request";
  }

  function showFormError(html) {
    els.formError.innerHTML = html;
    els.formError.hidden = false;
  }

  function buildPayload(s) {
    const addonsText = s.addons.length ? s.addons.map((a) => `${a.name} (${money(a.price)})`).join(", ") : "None";
    const totalText = s.isHardware ? `${money(s.total)} + hardware components (to be quoted)` : money(s.total);
    return {
      _subject: `New ${s.level ? s.level.toLowerCase() + " " : ""}project request: ${s.name} (${s.domain ? s.domain.short : "?"}, ${money(s.total)})`,
      _template: "table",
      _captcha: "false",
      ...(s.email ? { _replyto: s.email } : {}),
      "Name": s.name,
      "Mobile": "+91 " + s.phone.replace(/^(\d{5})(\d{5})$/, "$1 $2"),
      "Email": s.email || "Not given",
      "Request": kindLabel(s.kind),
      "Project type": s.level,
      "Domain": s.domain ? s.domain.name : "",
      "Project title": s.kind === "custom" ? s.title : "N/A (wants an existing project; contact the student)",
      "Notes": s.notes || "None",
      "Add-ons": addonsText,
      "Domain price": s.isHardware ? "Based on components" : money(s.domainPrice),
      "Add-ons total": money(s.addonsTotal),
      "Estimated total": totalText,
      "Submitted at": new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }),
    };
  }

  const contactFallback = () =>
    `Please call <a href="${adminTel}">${adminDisplay}</a> or <a href="${waLink(`Hi ${CONFIG.businessName}, I'd like to request a project.`)}" target="_blank" rel="noopener">message us on WhatsApp</a>.`;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    submitted = true;
    els.formError.hidden = true;

    const { s, bad } = validateAll();
    if (bad.length) {
      showFormError(
        `<svg class="icon" aria-hidden="true"><use href="#i-alert"/></svg><span>${
          bad.length === 1 ? "One thing needs fixing" : `${bad.length} things need fixing`
        } before we can send this. They're marked in red.</span>`
      );
      const first = bad[0];
      const target =
        document.getElementById(first) || form.querySelector(`input[name="${first}"]`);
      const step = target && target.closest(".step");
      (step || target).scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => target && target.focus({ preventScroll: true }), 350);
      return;
    }

    // Bots fill hidden fields; pretend success and send nothing
    if (s.honey) return showSuccess(s);

    setLoading(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(buildPayload(s)),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && String(data.success) === "true") {
        showSuccess(s);
      } else if (/activat/i.test(data.message || "")) {
        showFormError(
          `<svg class="icon" aria-hidden="true"><use href="#i-alert"/></svg><span>Our online form is still being set up, so this request didn't go through. ${contactFallback()}</span>`
        );
      } else {
        throw new Error(data.message || `HTTP ${res.status}`);
      }
    } catch (err) {
      console.error("Request failed:", err);
      showFormError(
        `<svg class="icon" aria-hidden="true"><use href="#i-alert"/></svg><span>We couldn't send your request${
          err.name === "AbortError" ? " (the connection timed out)" : ""
        }. Check your internet and try again, or ${contactFallback().replace(/^Please c/, "c")}</span>`
      );
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  });

  /* ---------- Success ---------- */
  function showSuccess(s) {
    const row = (dt, dd, cls = "") => `<div class="${cls}"><dt>${dt}</dt><dd>${escapeHtml(dd)}</dd></div>`;
    els.successSummary.innerHTML = `<dl>
      ${row("Request", kindLabel(s.kind))}
      ${row("Project type", s.level)}
      ${row("Domain", s.domain.name)}
      ${s.kind === "custom" ? row("Title", s.title) : ""}
      ${row("Add-ons", s.addons.length ? s.addons.map((a) => a.name).join(", ") : "None")}
      ${row(s.isHardware ? "Total so far" : "Estimated total", s.isHardware ? `${money(s.total)} + parts` : money(s.total), "sum-total")}
    </dl>`;
    $('[data-success="name"]').textContent = s.name.split(/\s+/)[0];
    $('[data-success="phone"]').textContent = "+91 " + s.phone.replace(/^(\d{5})(\d{5})$/, "$1 $2");
    $$('[data-whatsapp="followup"]').forEach(
      (a) =>
        (a.href = waLink(
          `Hi ${CONFIG.businessName}, I just sent a project request on your website. Name: ${s.name}. ${s.level} project in ${s.domain.name}, total ${money(s.total)}.`
        ))
    );

    els.orderView.hidden = true;
    els.intro.hidden = true;
    els.successView.hidden = false;
    updateMiniTotal(s);
    window.scrollTo({ top: 0, behavior: "smooth" });
    els.successView.focus({ preventScroll: true });
  }

  $("#newRequestBtn").addEventListener("click", () => {
    form.reset();
    submitted = false;
    touched.clear();
    ORDER.forEach((k) => showError(k, ""));
    els.successView.hidden = true;
    els.orderView.hidden = false;
    els.intro.hidden = false;
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
    $("#name").focus({ preventScroll: true });
  });

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  render();
  lastTotal = 0;
})();
