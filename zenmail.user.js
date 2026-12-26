// ==UserScript==
// @name         Zenmail
// @namespace    zenmail
// @version      2.6.2
// @description  Legacy-HTML Gmail behavior with a modern design: dense list, text toolbar, instant UI, tracker blocking, redirect unwrapping, clean links, command palette, Markdown export, OTP quick-copy, anti-phishing checks. One file, nothing leaves your browser.
// @author       Zenmail contributors
// @match        https://mail.google.com/*
// @run-at       document-start
// @noframes
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_addValueChangeListener
// @grant        unsafeWindow
// @license      MIT
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0OCA0OCIgd2lkdGg9IjQ4IiBoZWlnaHQ9IjQ4Ij48ZGVmcz48bGluZWFyR3JhZGllbnQgaWQ9InptcGFwZXIiIHgxPSIwIiB5MT0iMCIgeDI9IjAuNyIgeTI9IjEiPjxzdG9wIG9mZnNldD0iMCIgc3RvcC1jb2xvcj0iI2Y4ZjNlOSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iI2VlZTZkMyIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjwhLS0gcGFwZXIgdGlsZSAtLT48cmVjdCB4PSIxLjUiIHk9IjEuNSIgd2lkdGg9IjQ1IiBoZWlnaHQ9IjQ1IiByeD0iMTEiIGZpbGw9InVybCgjem1wYXBlcikiLz48IS0tIGluayBlbnPFjTogMjk2wrAgYnJ1c2ggc3Ryb2tlLCBvcGVuIGF0IHRoZSB0b3AtcmlnaHQgLS0+PHBhdGggZD0iTTM4LjYxIDIwLjYzIEExNSAxNSAwIDEgMSAyNy4zOCA5LjM5IgogICAgICAgIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzI2MjExYiIgc3Ryb2tlLXdpZHRoPSIzLjgiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjwhLS0gZW52ZWxvcGUgZmxhcCAtLT48cGF0aCBkPSJNMTYuNSAyMC41IEwyNCAyOC41IEwzMS41IDIwLjUiCiAgICAgICAgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMjYyMTFiIiBzdHJva2Utd2lkdGg9IjMuMiIKICAgICAgICBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48IS0tIHZlcm1pbGxpb24gc2VhbCBpbiB0aGUgb3BlbmluZyAtLT48Y2lyY2xlIGN4PSIzNC42IiBjeT0iMTMuNCIgcj0iMi41IiBmaWxsPSIjZDA0NTNhIi8+PC9zdmc+
// @supportURL   https://github.com/AmenTheRock/zenmail/issues
// @homepageURL  https://github.com/AmenTheRock/zenmail
// ==/UserScript==

/* =====================================================================
 * ZENMAIL v2.2 — legacy-HTML Gmail behavior, modern design, power tools.
 *
 *   1. CSS hides everything CSS can hide; JS only tags what CSS can't
 *      reach (ads, promos, aria-label sweeps). Toggles are html classes,
 *      so a preference change never re-runs JavaScript logic.
 *   2. Every hide has a fallback chain: stable attribute/aria selector
 *      first, obfuscated class last.
 *   3. The stylesheet owns its survival: re-injected on <head> rebuild,
 *      migrated from <html> once <head> exists, verified by a watcher.
 *   4. Sweeps are cheap, batched (rAF/microtask), and idempotent; every
 *      pass runs in its own try/catch (the Simplify "safely" pattern).
 *   5. Every UI builder uses createElement/textContent via el()/svgEl(),
 *      never innerHTML — Gmail enforces Trusted Types CSP.
 *   6. Zero external network calls: everything runs 100% locally in your
 *      browser using Gmail's own DOM and hash router.
 *
 * Sections:
 *   0.  Metadata + constants
 *   1.  Utilities (incl. CSP-safe el/svgEl builders)
 *   2.  Preferences & state
 *   3.  Style manager (inject / migrate / survive head rebuilds)
 *   4.  CSS (zm- namespace, --zm-* variables, print & dark-loading CSS)
 *   5.  Tagging & DOM passes (ads, promos, Gemini, upgrade,
 *       sender email, OTP chips, full dates, toolbar labels, action bar,
 *       rectangular search, Hide/Show Inbox, attachments on top, quotes)
 *   6.  Tracker blocking + banner (with layout-spacer exclusion)
 *   7.  Link cleaner + redirect unwrapper + anti-phishing hover check
 *       + unsubscribe / filter-sender pills
 *   8.  Markdown export (copy thread as clean LLM-ready Markdown)
 *   9.  Favicon badge + PWA app badge + tab title unread silencer
 *   10. Toast + settings panel
 *   11. Command palette (Ctrl+K), shortcuts overlay, zen mode, what's new
 *   12. Keyboard shortcuts
 *   13. Observers + bootstrap
 * ===================================================================== */

(function () {
  "use strict";

  /* =====================================================================
   * 0. METADATA + CONSTANTS
   * ===================================================================== */

  const ZM_VERSION = "2.6.2";
  const PREFS_KEY = "zenmail:prefs";
  const STATE_KEY = "zenmail:state";
  const LOG = "[Zenmail]";

  const BLANK_PIXEL =
    "data:image/gif;base64,R0lGODlhAQABAIAAAPLt4gAAACwAAAAAAQABAAACAUwAOw==";


  /* =====================================================================
   * 1. UTILITIES
   * ===================================================================== */

  const log = (...a) => { try { console.log(LOG, ...a); } catch { /* */ } };
  const warn = (...a) => { try { console.warn(LOG, ...a); } catch { /* */ } };

  const $ = (sel, root) => { try { return (root || document).querySelector(sel); } catch { return null; } };
  const $$ = (sel, root) => { try { return Array.from((root || document).querySelectorAll(sel)); } catch { return []; } };

  const whenReady = (selector, timeout = 30000) =>
    new Promise((resolve) => {
      const found = $(selector);
      if (found) return resolve(found);
      const start = Date.now();
      const timer = setInterval(() => {
        const node = $(selector);
        if (node) {
          clearInterval(timer);
          resolve(node);
        } else if (Date.now() - start > timeout) {
          clearInterval(timer);
          resolve(null);
        }
      }, 150);
    });

  // Synthetic click: Gmail uses div[role=button], so a plain .click() is
  // not always enough. Fires the full pointer/mouse sequence.
  const clickButton = (node) => {
    if (!node) return false;
    try {
      ["pointerdown", "mousedown", "pointerup", "mouseup", "click"].forEach((type) => {
        node.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window }));
      });
    } catch {
      try { node.click(); } catch { /* give up */ }
    }
    return true;
  };

  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.cssText = "position:fixed;left:-9999px";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        return true;
      } catch {
        return false;
      }
    }
  };

  const safely = (name, fn) => {
    try {
      fn();
    } catch (e) {
      warn("pass failed:", name, e && e.message ? e.message : e);
    }
  };

  /* ---------- CSP-safe DOM builders (Trusted Types compliant) ---------- */
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };

  const NS_SVG = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs) => {
    const node = document.createElementNS(NS_SVG, tag);
    if (attrs) Object.keys(attrs).forEach((k) => node.setAttribute(k, attrs[k]));
    return node;
  };

  const clearEl = (node) => {
    while (node.firstChild) node.removeChild(node.firstChild);
  };

  const getBaseDomain = (hostname) => {
    const parts = (hostname || "").toLowerCase().replace(/^\.+|\.+$/g, "").split(".").filter(Boolean);
    if (parts.length <= 2) return parts.join(".");
    const multiTld = new Set(["co.uk", "org.uk", "gov.uk", "ac.uk", "com.au", "co.jp", "co.nz", "com.br", "co.in", "com.mx", "co.za"]);
    const tail = parts.slice(-2).join(".");
    if (multiTld.has(tail) && parts.length >= 3) return parts.slice(-3).join(".");
    return tail;
  };


  /* =====================================================================
   * 2. PREFERENCES & STATE
   * ===================================================================== */

  const DEFAULTS = {
    master: true,               // master switch
    // Basic HTML mode
    legacyMode: true,           // dense list, text nav, classic toolbar, flat look
    compactRows: true,          // tighter list rows
    toolbarLabels: true,        // text labels on toolbar icons
    actionBar: true,            // always-visible text buttons (Archive, Delete…)
    hideBigReplyBtns: false,    // hide oversized bottom Reply/Forward pills
    flashPreview: false,        // experimental: instant cached inbox + Atom unread feed on load
    atomEqual: false,           // restyle live Gmail inbox to match Flash/Atom preview UI
    // Interface
    hideAppBar: true,           // apps grid, support, Upgrade chip in top bar
    hideChatMeet: true,         // Chat & Meet sections in left nav
    hideGemini: true,           // Gemini button, panes, AI chips
    hideSidePanel: true,        // Calendar / Keep / Tasks rail
    hideFooter: true,           // storage & usage footer
    hideTabs: true,             // category tabs strip
    hideAds: true,              // sponsored rows and ad chips
    hidePromos: false,          // rows labeled Promotions
    hideImportance: true,       // importance-marker column
    hideStars: false,           // star column
    hideInboxButton: false,     // Inbox When Ready style Show/Hide Inbox toggle
    darkLoadingScreen: true,    // prevent white flash on load in dark mode
    // List
    showSenderEmail: false,     // show full sender email address in rows
    otpQuickCopy: true,         // 2FA/OTP quick-copy chips on inbox rows
    fullDate: false,            // full timestamps on rows
    hideListCount: false,       // unread counts in left nav
    // Privacy & Security
    blockTrackers: true,        // block tracking pixels
    showTrackerCount: true,     // per-message "N trackers blocked" banner
    cleanLinks: true,           // strip utm_* / fbclid… from links
    unwrapRedirects: true,      // unwrap google.com/url?q= & click trackers
    autoCleanOnCopy: true,      // clean & unwrap URLs in copied text
    linkMismatchWarn: true,     // hover warning for spoofed/punycode/short links
    unsubscribePill: true,      // one-click unsubscribe pill
    // Reading & Compose
    messageWidth: 850,          // max email body width (px)
    listWidth: 1100,            // max list width (px)
    fontFace: "System",         // System | Serif | Mono
    fontSize: 14,               // email body font size (px)
    monoPlainText: false,       // monospace only for plain-text emails/compose
    darkEmailBody: false,       // soften white HTML bodies & compose in dark mode
    attachmentsOnTop: false,    // move message attachment bar above body
    collapseQuotes: false,      // auto-collapse quoted text with Show/Hide toggle
    reverseConversation: false, // newest message first in threads
    scrollToTopOnOpen: true,    // conversations open at the top
    cleanPrint: true,           // clean @media print / ?view=pt layout
    // Workflow & Behavior
    faviconBadge: true,         // unread count on the favicon
    pwaAppBadge: false,         // mirror unread count to OS/PWA app icon badge
    hideTabUnreadCount: false,  // strip "(N)" unread count from tab title
    quickSenderSearch: true,    // Alt+G & header pill to filter from sender
    markdownExport: true,       // Alt+M & header pill to copy thread as Markdown
    commandPalette: true,       // Ctrl+K / ⌘K quick action palette
    keyboardHelp: true,         // "?" opens the shortcut overlay
    showWhatsNew: true,         // one-time toast per version
    mascot: false,             // Agetha mascot face replaces the Atom glyph (menu toggle)
  };

  const storage = {
    get(key, fallback) {
      try {
        if (typeof GM_getValue === "function") {
          const v = GM_getValue(key, undefined);
          if (v !== undefined) return v;
        }
      } catch { /* ignore */ }
      try {
        const raw = localStorage.getItem(key);
        if (raw !== null) return JSON.parse(raw);
      } catch { /* ignore */ }
      return fallback;
    },
    set(key, value) {
      try {
        if (typeof GM_setValue === "function") GM_setValue(key, value);
      } catch { /* ignore */ }
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch { /* ignore */ }
    },
  };

  const sanitizePrefs = (prefs) => {
    const out = {};
    if (!prefs || typeof prefs !== "object") return out;
    Object.keys(DEFAULTS).forEach((k) => {
      if (k in prefs && typeof prefs[k] === typeof DEFAULTS[k]) out[k] = prefs[k];
    });
    return out;
  };

  let userPrefs = sanitizePrefs(storage.get(PREFS_KEY, {}));

  const pref = new Proxy({ ...DEFAULTS }, {
    get(target, prop) {
      if (prop in userPrefs) return userPrefs[prop];
      return target[prop];
    },
    set(target, prop, value) {
      target[prop] = value;
      if (JSON.stringify(value) === JSON.stringify(DEFAULTS[prop])) delete userPrefs[prop];
      else userPrefs[prop] = value;
      storage.set(PREFS_KEY, userPrefs);
      return true;
    },
  });

  let state = Object.assign({ seenVersion: "", lastDark: false, inboxHidden: false }, storage.get(STATE_KEY, {}));
  const saveState = () => storage.set(STATE_KEY, state);

  const FONT_STACKS = {
    System: "-apple-system, 'Segoe UI', Roboto, Arial, sans-serif",
    Serif: "Georgia, 'Times New Roman', serif",
    Mono: "'SF Mono', Consolas, 'Courier New', monospace",
  };

  const applyPrefsToClasses = () => {
    const html = document.documentElement;
    const t = (cls, on) => html.classList.toggle(cls, !!on);
    t("zm-master", pref.master);
    t("zm-width", pref.master);
    t("zm-hide-appbar", pref.hideAppBar);
    t("zm-hide-chatmeet", pref.hideChatMeet);
    t("zm-hide-gemini", pref.hideGemini);
    t("zm-hide-side", pref.hideSidePanel);
    t("zm-hide-footer", pref.hideFooter);
    t("zm-hide-tabs", pref.hideTabs);
    t("zm-hide-ads", pref.hideAds);
    t("zm-hide-promos", pref.hidePromos);
    t("zm-hide-importance", pref.hideImportance);
    t("zm-hide-stars", pref.hideStars);
    t("zm-hide-counts", pref.hideListCount);
    t("zm-hide-big-reply", pref.hideBigReplyBtns);
    const savedDark = !!(state.lastDark || (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches));
    t("zm-dark-loading", pref.darkLoadingScreen && savedDark);
    if (!html.dataset.zmDarkLive && savedDark) html.classList.add("zm-dark");
    t("zm-atom-equal", pref.atomEqual);
    t("zm-dark-body", pref.darkEmailBody);
    t("zm-mono-plain", pref.monoPlainText);
    t("zm-reverse-conv", pref.reverseConversation);
    t("zm-clean-print", pref.cleanPrint);
    t("zm-full-date", pref.fullDate);
    t("zm-compact-rows", pref.compactRows || pref.legacyMode);
    t("zm-sender-email", pref.showSenderEmail);
    t("zm-toolbar-labels", pref.toolbarLabels && pref.legacyMode);
    t("zm-legacy", pref.legacyMode);
    t("zm-inbox-hidden", pref.hideInboxButton && state.inboxHidden);
    html.style.setProperty("--zm-msg-w", pref.messageWidth + "px");
    html.style.setProperty("--zm-list-w", pref.listWidth + "px");
    html.style.setProperty("--zm-font-size", pref.fontSize + "px");
    html.style.setProperty("--zm-font-family", FONT_STACKS[pref.fontFace] || FONT_STACKS.System);
  };


  /* =====================================================================
   * 3. STYLE MANAGER
   * ===================================================================== */

  const styleManager = {
    el: null,
    migrated: false,

    ensure() {
      if (this.el && this.el.isConnected) return this.el;
      const node = document.createElement("style");
      node.id = "zm-style";
      node.textContent = CSS;
      const mount = document.head || document.documentElement;
      if (!mount) return null;
      mount.appendChild(node);
      this.el = node;
      return node;
    },

    migrate() {
      if (this.migrated) return;
      if (this.el && this.el.isConnected && this.el.parentElement === document.head) {
        this.migrated = true;
        return;
      }
      let tries = 0;
      const timer = setInterval(() => {
        tries += 1;
        if (!document.head) {
          if (tries >= 12) clearInterval(timer);
          return;
        }
        clearInterval(timer);
        if (!this.el) this.ensure();
        if (this.el) {
          document.head.appendChild(this.el);
          this.migrated = true;
          log("style migrated into <head>");
        }
      }, 250);
    },

    guard() {
      const reattach = () => {
        if (!this.el) return;
        if (!this.el.isConnected) {
          (document.head || document.documentElement).appendChild(this.el);
          log("style node re-attached after removal");
        }
      };
      try {
        new MutationObserver(reattach).observe(document.documentElement, {
          childList: true,
          subtree: true,
        });
      } catch { /* observer unavailable */ }
      let fast = 60;
      setInterval(() => {
        reattach();
        if (fast > 0) fast -= 1;
      }, 2000);
      const slow = setInterval(() => reattach(), 10000);
      window.addEventListener("beforeunload", () => clearInterval(slow), { once: true });
    },

    init() {
      this.ensure();
      this.migrate();
      this.guard();
    },
  };


  /* =====================================================================
   * 4. CSS
   * ===================================================================== */

  const CSS = `
    html.zm-master {
      --zm-blue: #1a73e8;
      --zm-border: rgba(0,0,0,.10);
      --zm-gray: #5f6368;
      --zm-row-border: rgba(60,64,67,.12);
      --zm-row-h: 36px;
      --zm-tb-label: #5f6368;
      --zm-link: #1155cc;
      --zm-selbg: rgba(26,115,232,.12);
      --zm-border-strong: #a8a8a8;
      --zm-surface: #fff;
      --zm-text: #202124;
    }
    html.zm-master.zm-dark {
      --zm-border: rgba(255,255,255,.12);
      --zm-row-border: rgba(255,255,255,.10);
      --zm-tb-label: #9aa0a6;
      --zm-link: #8ab4f8;
      --zm-selbg: rgba(138,180,248,.16);
      --zm-border-strong: #5f6368;
      --zm-surface: #2d2f31;
      --zm-text: #e8eaed;
    }

    /* ============ Dark loading screen (no white splash flash) ============ */
    html.zm-master.zm-dark-loading #loading,
    html.zm-master.zm-dark-loading #stb,
    html.zm-master.zm-dark-loading .la-c.la-l,
    html.zm-master.zm-dark-loading .la-c.la-r,
    html.zm-master.zm-dark-loading .la-b .la-l,
    html.zm-master.zm-dark-loading .la-k .la-m {
      background-color: #111111 !important;
      background: #111111 !important;
      color: #e8eaed !important;
    }
    html.zm-master.zm-dark-loading #loading .msg,
    html.zm-master.zm-dark-loading #loading .msgb,
    html.zm-master.zm-dark-loading #loading .submit_as_linkm {
      color: #9aa0a6 !important;
    }

    /* ============ Top bar extras (apps grid, support, Upgrade) ============ */
    html.zm-master.zm-hide-appbar #gbwa,
    html.zm-master.zm-hide-appbar .zo,
    html.zm-master.zm-hide-appbar .zm-appbar-hidden,
    html.zm-master.zm-hide-appbar #gb .s1rbBe,
    html.zm-master.zm-hide-appbar #gb [data-pep-id="global-pep-gmail"],
    html.zm-master.zm-hide-appbar [data-pep-id="global-pep-gmail"],
    html.zm-master.zm-hide-appbar #gb .kpjYwe[data-rp-onramp-container],
    html.zm-master.zm-hide-appbar #gb [data-rp-placement-id="gemkick-pep-icon-callout-id"],
    html.zm-master.zm-hide-appbar #gb [aria-label="Upgrade"],
    html.zm-master.zm-hide-appbar #gb [data-tooltip="Upgrade"] { display: none !important; }

    /* ============ Gemini: button, panes, chips, upsells ============ */
    html.zm-master.zm-hide-gemini .XyWBof,
    html.zm-master.zm-hide-gemini .GYfbG,
    html.zm-master.zm-hide-gemini .KYatzc,
    html.zm-master.zm-hide-gemini .Zmxtcf,
    html.zm-master.zm-hide-gemini .r4vW1e,
    html.zm-master.zm-hide-gemini .MxSLJe,
    html.zm-master.zm-hide-gemini .eJPjde,
    html.zm-master.zm-hide-gemini .einvLd,
    html.zm-master.zm-hide-gemini .aUx,
    html.zm-master.zm-hide-gemini .I6agWe,
    html.zm-master.zm-hide-gemini button[aria-label="Try Gemini"],
    html.zm-master.zm-hide-gemini div[data-ext-name="GeminiAd"],
    html.zm-master.zm-hide-gemini div[jscontroller="xdV2Hc"],
    html.zm-master.zm-hide-gemini .appsElementsSidekickEntryPointRoot,
    html.zm-master.zm-hide-gemini .appsElementsSidekickAuroraEntryPointRoot,
    html.zm-master.zm-hide-gemini .zm-gemini-hidden { display: none !important; }

    /* ============ Side panel (Calendar / Keep / Tasks rail) ============ */
    html.zm-master.zm-hide-side .bAw,
    html.zm-master.zm-hide-side .WN9Ejb,
    html.zm-master.zm-hide-side .bq9,
    html.zm-master.zm-hide-side .brC-aT5-aOt-Jw,
    html.zm-master.zm-hide-side [aria-label="Show side panel"],
    html.zm-master.zm-hide-side [aria-label="Hide side panel"] { display: none !important; }

    /* ============ Chat & Meet ============ */
    html.zm-master.zm-hide-chatmeet .akc,
    html.zm-master.zm-hide-chatmeet div[gh="c"],
    html.zm-master.zm-hide-chatmeet .aND,
    html.zm-master.zm-hide-chatmeet .Xa.wT,
    html.zm-master.zm-hide-chatmeet div[data-test-id="chat-section"],
    html.zm-master.zm-hide-chatmeet div[data-test-id="spaces-section"],
    html.zm-master.zm-hide-chatmeet div[data-test-id="meet-section"],
    html.zm-master.zm-hide-chatmeet div[aria-label="Chat and Spaces"],
    html.zm-master.zm-hide-chatmeet div[aria-label="Meet"] { display: none !important; }

    /* ============ Footer / storage bar ============ */
    html.zm-master.zm-hide-footer .aeG,
    html.zm-master.zm-hide-footer .pfiaof,
    html.zm-master.zm-hide-footer .apO,
    html.zm-master.zm-hide-footer div[role="contentinfo"],
    html.zm-master.zm-hide-footer div:has(> a[href*="one.google.com"]) { display: none !important; }

    /* ============ Category tabs ============ */
    html.zm-master.zm-hide-tabs .aKh,
    html.zm-master.zm-hide-tabs tr[role="tablist"] { display: none !important; }

    /* ============ Ads & Promos ============ */
    html.zm-master.zm-hide-ads .zA.advert,
    html.zm-master.zm-hide-ads .zA[data-zm-ad],
    html.zm-master.zm-hide-ads [role="main"] .zA:has(.ast:not(:empty)),
    html.zm-master.zm-hide-ads [role="main"] .zA:has(.FFM8Yd:not(:empty)),
    html.zm-master.zm-hide-ads [role="main"] .zA:has(span[data-is-advertisement]),
    html.zm-master.zm-hide-ads [role="main"] tr:has(td[style*="visibility: hidden"] div[role="checkbox"]),
    html.zm-master.zm-hide-ads div[data-elevated-container-view-type="timely_bump"],
    html.zm-master.zm-hide-ads .zA .a3x,
    html.zm-master.zm-hide-ads .zA img[aria-label="Why this ad?"],
    html.zm-master.zm-hide-ads iframe[src*="pagead2.googlesyndication.com"] { display: none !important; }
    html.zm-master.zm-hide-promos .zA[data-zm-promo] { display: none !important; }

    /* ============ Importance markers, stars, big reply pills, nav counts ============ */
    html.zm-master.zm-hide-importance .zA .xY.WA,
    html.zm-master.zm-hide-importance .zA .xY.bnk,
    html.zm-master.zm-hide-importance .zA .a9q,
    html.zm-master.zm-hide-importance .ha .pG:has(.pH.a9q),
    html.zm-master.zm-hide-importance .ha .pG:has(.pH-A7.a9q) { display: none !important; }
    html.zm-master.zm-hide-stars .zA .apU { display: none !important; }
    html.zm-master.zm-hide-counts .aeN .bsU,
    html.zm-master.zm-hide-counts [role="navigation"] .bsU { display: none !important; }
    html.zm-master.zm-hide-big-reply .amn > .ams { display: none !important; }

    /* ============ Hide Inbox toggle (Inbox When Ready style) ============ */
    html.zm-master.zm-inbox-hidden [role="main"] .ae4 .Cp,
    html.zm-master.zm-inbox-hidden [role="main"] .aeF .Cp { display: none !important; }
    .zm-inbox-placeholder {
      padding: 40px 24px; text-align: center; color: var(--zm-gray);
      font-family: -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
      font-size: 14px;
    }
    .zm-inbox-placeholder button {
      margin-top: 12px;
    }

    /* ============ Legacy mode: dense, flat, instant ============ */
    html.zm-master.zm-compact-rows { --zm-row-h: 32px; }
    html.zm-master.zm-legacy { --zm-row-h: 28px; }
    html.zm-master.zm-compact-rows .zA { height: var(--zm-row-h) !important; }
    html.zm-master.zm-compact-rows .zA .xY {
      padding-top: 2px !important; padding-bottom: 2px !important;
    }
    html.zm-master.zm-legacy .zA,
    html.zm-master.zm-legacy .zA *,
    html.zm-master.zm-legacy .TO,
    html.zm-master.zm-legacy .TO *,
    html.zm-master.zm-legacy .G-atb,
    html.zm-master.zm-legacy .G-atb *,
    html.zm-master.zm-legacy .J-M,
    html.zm-master.zm-legacy .J-M * { transition: none !important; }

    html.zm-master.zm-legacy .bkK > .nH {
      border-radius: 0 !important;
      border: 1px solid var(--zm-border-strong) !important;
    }
    html.zm-master.zm-legacy .zA {
      box-shadow: none !important;
      border-bottom: 1px solid var(--zm-row-border) !important;
    }
    html.zm-master.zm-legacy .zA.zE .PF { position: relative; }
    html.zm-master.zm-legacy .zA.zE .PF::before {
      content: ""; position: absolute; left: 0; top: 4px; bottom: 4px; width: 3px;
      border-radius: 2px; background: var(--zm-blue);
    }
    html.zm-master.zm-legacy .TO { min-height: 28px !important; }
    html.zm-master.zm-legacy .aeN { min-width: 180px; }
    html.zm-master.zm-legacy .G-atb { min-height: 40px !important; }
    html.zm-master.zm-legacy .G-atb .asa { padding: 2px 6px; }

    /* Pure-CSS text-only toolbar buttons matching .zm-actionbar (no icons) */
    html.zm-master.zm-toolbar-labels :is(.G-atb, [gh="tm"], [gh="mtb"]) [role="button"]:is(
      [act="19"], [aria-label^="Back" i], [data-tooltip^="Back" i], [title^="Back" i],
      [act="7"], [aria-label="Archive" i], [data-tooltip="Archive" i], [title="Archive" i], [aria-label^="Archive " i], [aria-label^="Archive (" i],
      [act="9"], [aria-label="Report spam" i], [data-tooltip="Report spam" i], [title="Report spam" i], [aria-label^="Report spam " i], [aria-label^="Report spam (" i],
      [act="10"], [aria-label="Delete" i], [data-tooltip="Delete" i], [title="Delete" i], [aria-label^="Delete " i], [aria-label^="Delete (" i],
      [act="1"], [aria-label="Mark as read" i], [data-tooltip="Mark as read" i], [title="Mark as read" i], [aria-label^="Mark as read " i], [aria-label^="Mark as read (" i],
      [act="2"], [aria-label="Mark as unread" i], [data-tooltip="Mark as unread" i], [title="Mark as unread" i], [aria-label^="Mark as unread " i], [aria-label^="Mark as unread (" i],
      [act="290"], [aria-label="Snooze" i], [data-tooltip="Snooze" i], [title="Snooze" i], [aria-label^="Snooze " i], [aria-label^="Snooze (" i],
      [act="95"], [aria-label="Add to Tasks" i], [data-tooltip="Add to Tasks" i], [title="Add to Tasks" i],
      [aria-label="Move to" i], [data-tooltip="Move to" i], [title="Move to" i],
      [aria-label="Labels" i], [data-tooltip="Labels" i], [title="Labels" i]
    ) {
      width: auto !important;
      min-width: auto !important;
      height: auto !important;
      padding: 3px 8px !important;
      margin: 0 2px !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      background: none !important;
      border: 1px solid transparent !important;
      border-radius: 3px !important;
      overflow: visible !important;
      opacity: 1 !important;
    }
    html.zm-master.zm-toolbar-labels :is(.G-atb, [gh="tm"], [gh="mtb"]) [role="button"]:is(
      [act="19"], [aria-label^="Back" i], [data-tooltip^="Back" i], [title^="Back" i],
      [act="7"], [aria-label="Archive" i], [data-tooltip="Archive" i], [title="Archive" i], [aria-label^="Archive " i], [aria-label^="Archive (" i],
      [act="9"], [aria-label="Report spam" i], [data-tooltip="Report spam" i], [title="Report spam" i], [aria-label^="Report spam " i], [aria-label^="Report spam (" i],
      [act="10"], [aria-label="Delete" i], [data-tooltip="Delete" i], [title="Delete" i], [aria-label^="Delete " i], [aria-label^="Delete (" i],
      [act="1"], [aria-label="Mark as read" i], [data-tooltip="Mark as read" i], [title="Mark as read" i], [aria-label^="Mark as read " i], [aria-label^="Mark as read (" i],
      [act="2"], [aria-label="Mark as unread" i], [data-tooltip="Mark as unread" i], [title="Mark as unread" i], [aria-label^="Mark as unread " i], [aria-label^="Mark as unread (" i],
      [act="290"], [aria-label="Snooze" i], [data-tooltip="Snooze" i], [title="Snooze" i], [aria-label^="Snooze " i], [aria-label^="Snooze (" i],
      [act="95"], [aria-label="Add to Tasks" i], [data-tooltip="Add to Tasks" i], [title="Add to Tasks" i],
      [aria-label="Move to" i], [data-tooltip="Move to" i], [title="Move to" i],
      [aria-label="Labels" i], [data-tooltip="Labels" i], [title="Labels" i]
    ):hover {
      border-color: var(--zm-border) !important;
      background: rgba(128,128,128,.10) !important;
    }
    html.zm-master.zm-toolbar-labels :is(.G-atb, [gh="tm"], [gh="mtb"]) [role="button"]:is(
      [act="19"], [aria-label^="Back" i], [data-tooltip^="Back" i], [title^="Back" i],
      [act="7"], [aria-label="Archive" i], [data-tooltip="Archive" i], [title="Archive" i], [aria-label^="Archive " i], [aria-label^="Archive (" i],
      [act="9"], [aria-label="Report spam" i], [data-tooltip="Report spam" i], [title="Report spam" i], [aria-label^="Report spam " i], [aria-label^="Report spam (" i],
      [act="10"], [aria-label="Delete" i], [data-tooltip="Delete" i], [title="Delete" i], [aria-label^="Delete " i], [aria-label^="Delete (" i],
      [act="1"], [aria-label="Mark as read" i], [data-tooltip="Mark as read" i], [title="Mark as read" i], [aria-label^="Mark as read " i], [aria-label^="Mark as read (" i],
      [act="2"], [aria-label="Mark as unread" i], [data-tooltip="Mark as unread" i], [title="Mark as unread" i], [aria-label^="Mark as unread " i], [aria-label^="Mark as unread (" i],
      [act="290"], [aria-label="Snooze" i], [data-tooltip="Snooze" i], [title="Snooze" i], [aria-label^="Snooze " i], [aria-label^="Snooze (" i],
      [act="95"], [aria-label="Add to Tasks" i], [data-tooltip="Add to Tasks" i], [title="Add to Tasks" i],
      [aria-label="Move to" i], [data-tooltip="Move to" i], [title="Move to" i],
      [aria-label="Labels" i], [data-tooltip="Labels" i], [title="Labels" i]
    ) .asa,
    html.zm-master.zm-toolbar-labels :is(.G-atb, [gh="tm"], [gh="mtb"]) [role="button"]:is(
      [act="19"], [aria-label^="Back" i], [data-tooltip^="Back" i], [title^="Back" i],
      [act="7"], [aria-label="Archive" i], [data-tooltip="Archive" i], [title="Archive" i], [aria-label^="Archive " i], [aria-label^="Archive (" i],
      [act="9"], [aria-label="Report spam" i], [data-tooltip="Report spam" i], [title="Report spam" i], [aria-label^="Report spam " i], [aria-label^="Report spam (" i],
      [act="10"], [aria-label="Delete" i], [data-tooltip="Delete" i], [title="Delete" i], [aria-label^="Delete " i], [aria-label^="Delete (" i],
      [act="1"], [aria-label="Mark as read" i], [data-tooltip="Mark as read" i], [title="Mark as read" i], [aria-label^="Mark as read " i], [aria-label^="Mark as read (" i],
      [act="2"], [aria-label="Mark as unread" i], [data-tooltip="Mark as unread" i], [title="Mark as unread" i], [aria-label^="Mark as unread " i], [aria-label^="Mark as unread (" i],
      [act="290"], [aria-label="Snooze" i], [data-tooltip="Snooze" i], [title="Snooze" i], [aria-label^="Snooze " i], [aria-label^="Snooze (" i],
      [act="95"], [aria-label="Add to Tasks" i], [data-tooltip="Add to Tasks" i], [title="Add to Tasks" i],
      [aria-label="Move to" i], [data-tooltip="Move to" i], [title="Move to" i],
      [aria-label="Labels" i], [data-tooltip="Labels" i], [title="Labels" i]
    )::before {
      display: none !important;
    }
    html.zm-master.zm-toolbar-labels :is(.G-atb, [gh="tm"], [gh="mtb"]) [role="button"]:is(
      [act="19"], [aria-label^="Back" i], [data-tooltip^="Back" i], [title^="Back" i],
      [act="7"], [aria-label="Archive" i], [data-tooltip="Archive" i], [title="Archive" i], [aria-label^="Archive " i], [aria-label^="Archive (" i],
      [act="9"], [aria-label="Report spam" i], [data-tooltip="Report spam" i], [title="Report spam" i], [aria-label^="Report spam " i], [aria-label^="Report spam (" i],
      [act="10"], [aria-label="Delete" i], [data-tooltip="Delete" i], [title="Delete" i], [aria-label^="Delete " i], [aria-label^="Delete (" i],
      [act="1"], [aria-label="Mark as read" i], [data-tooltip="Mark as read" i], [title="Mark as read" i], [aria-label^="Mark as read " i], [aria-label^="Mark as read (" i],
      [act="2"], [aria-label="Mark as unread" i], [data-tooltip="Mark as unread" i], [title="Mark as unread" i], [aria-label^="Mark as unread " i], [aria-label^="Mark as unread (" i],
      [act="290"], [aria-label="Snooze" i], [data-tooltip="Snooze" i], [title="Snooze" i], [aria-label^="Snooze " i], [aria-label^="Snooze (" i],
      [act="95"], [aria-label="Add to Tasks" i], [data-tooltip="Add to Tasks" i], [title="Add to Tasks" i],
      [aria-label="Move to" i], [data-tooltip="Move to" i], [title="Move to" i],
      [aria-label="Labels" i], [data-tooltip="Labels" i], [title="Labels" i]
    )::after {
      font-size: 12px;
      font-weight: 400;
      color: var(--zm-link);
      white-space: nowrap;
      line-height: 1.4;
      font-family: inherit;
    }
    html.zm-master.zm-toolbar-labels :is(.G-atb, [gh="tm"], [gh="mtb"]) [role="button"]:is([act="19"], [aria-label^="Back" i], [data-tooltip^="Back" i], [title^="Back" i])::after { content: "Back"; }
    html.zm-master.zm-toolbar-labels :is(.G-atb, [gh="tm"], [gh="mtb"]) [role="button"]:is([act="7"], [aria-label="Archive" i], [data-tooltip="Archive" i], [title="Archive" i], [aria-label^="Archive " i], [aria-label^="Archive (" i])::after { content: "Archive"; }
    html.zm-master.zm-toolbar-labels :is(.G-atb, [gh="tm"], [gh="mtb"]) [role="button"]:is([act="9"], [aria-label="Report spam" i], [data-tooltip="Report spam" i], [title="Report spam" i], [aria-label^="Report spam " i], [aria-label^="Report spam (" i])::after { content: "Report spam"; }
    html.zm-master.zm-toolbar-labels :is(.G-atb, [gh="tm"], [gh="mtb"]) [role="button"]:is([act="10"], [aria-label="Delete" i], [data-tooltip="Delete" i], [title="Delete" i], [aria-label^="Delete " i], [aria-label^="Delete (" i])::after { content: "Delete"; }
    html.zm-master.zm-toolbar-labels :is(.G-atb, [gh="tm"], [gh="mtb"]) [role="button"]:is([act="1"], [aria-label="Mark as read" i], [data-tooltip="Mark as read" i], [title="Mark as read" i], [aria-label^="Mark as read " i], [aria-label^="Mark as read (" i])::after { content: "Mark read"; }
    html.zm-master.zm-toolbar-labels :is(.G-atb, [gh="tm"], [gh="mtb"]) [role="button"]:is([act="2"], [aria-label="Mark as unread" i], [data-tooltip="Mark as unread" i], [title="Mark as unread" i], [aria-label^="Mark as unread " i], [aria-label^="Mark as unread (" i])::after { content: "Mark unread"; }
    html.zm-master.zm-toolbar-labels :is(.G-atb, [gh="tm"], [gh="mtb"]) [role="button"]:is([act="290"], [aria-label="Snooze" i], [data-tooltip="Snooze" i], [title="Snooze" i], [aria-label^="Snooze " i], [aria-label^="Snooze (" i])::after { content: "Snooze"; }
    html.zm-master.zm-toolbar-labels :is(.G-atb, [gh="tm"], [gh="mtb"]) [role="button"]:is([act="95"], [aria-label="Add to Tasks" i], [data-tooltip="Add to Tasks" i], [title="Add to Tasks" i])::after { content: "Tasks"; }
    html.zm-master.zm-toolbar-labels :is(.G-atb, [gh="tm"], [gh="mtb"]) [role="button"]:is([aria-label="Move to" i], [data-tooltip="Move to" i], [title="Move to" i])::after { content: "Move"; }
    html.zm-master.zm-toolbar-labels :is(.G-atb, [gh="tm"], [gh="mtb"]) [role="button"]:is([aria-label="Labels" i], [data-tooltip="Labels" i], [title="Labels" i])::after { content: "Labels"; }
    .zm-tb-label { display: none !important; }

    /* ============ Sender email address in rows ============ */
    .zm-sender-email {
      font-size: 11px; color: var(--zm-gray); margin-left: 6px;
      font-weight: 400; opacity: 0.85; cursor: pointer;
    }
    .zm-sender-email:hover { text-decoration: underline; color: var(--zm-link); }
    html.zm-master:not(.zm-sender-email) .zm-sender-email { display: none !important; }

    /* ============ OTP / 2FA quick-copy chip ============ */
    .zm-otp-chip {
      display: inline-flex; align-items: center; gap: 3px;
      margin-left: 6px; padding: 1px 7px; border-radius: 10px;
      font-size: 11px; font-weight: 600;
      font-family: 'SF Mono', Consolas, monospace;
      background: rgba(26,115,232,.12); color: var(--zm-blue);
      border: 1px solid rgba(26,115,232,.30); cursor: pointer;
      vertical-align: middle; line-height: 1.4;
    }
    .zm-otp-chip:hover { background: rgba(26,115,232,.22); }
    html.zm-master.zm-dark .zm-otp-chip {
      background: rgba(138,180,248,.18); color: #8ab4f8; border-color: rgba(138,180,248,.35);
    }

    /* ============ Reading width, fonts, mono plain-text, dark body, reverse ============ */
    html.zm-master .iY .adn .a3s {
      max-width: var(--zm-msg-w, 850px);
      margin-left: auto; margin-right: auto;
      font-size: var(--zm-font-size, 14px);
      font-family: var(--zm-font-family);
    }
    html.zm-master.zm-width .aeF > .Cp {
      max-width: var(--zm-list-w, 1100px);
      margin-left: auto; margin-right: auto;
    }
    html.zm-master.zm-mono-plain .ii.gt:not(:has(table, div[style*="font-family"], img[width])),
    html.zm-master.zm-mono-plain textarea.Ak,
    html.zm-master.zm-mono-plain .Am.Al.editable {
      font-family: 'SF Mono', Consolas, 'Courier New', monospace !important;
      font-size: 13px !important;
    }
    html.zm-master.zm-dark.zm-dark-body .iY .adn .a3s,
    html.zm-master.zm-dark.zm-dark-body .Am.Al.editable {
      background-color: #1f2124 !important;
      color: #e8eaed !important;
      border-radius: 6px;
      padding: 10px 14px;
    }
    html.zm-master.zm-dark.zm-dark-body .iY .adn .a3s a { color: #8ab4f8 !important; }
    html.zm-master.zm-reverse-conv div[role="list"].adF,
    html.zm-master.zm-reverse-conv .iY div[role="list"] {
      display: flex !important;
      flex-direction: column-reverse !important;
    }

    /* ============ Collapsible quoted text ============ */
    .zm-quote-toggle {
      display: inline-flex; align-items: center; gap: 4px;
      margin: 6px 0; padding: 2px 10px; border-radius: 12px;
      font-size: 11.5px; cursor: pointer;
      border: 1px solid var(--zm-border-strong);
      background: transparent; color: var(--zm-gray);
      font-family: -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
    }
    .zm-quote-toggle:hover { background: rgba(128,128,128,.12); }
    .zm-quote-hidden { display: none !important; }

    /* ============ Zen mode ============ */
    html.zm-master.zm-zen .aeF .ae4 { visibility: hidden; }
    html.zm-master.zm-zen .bGI .aKh { display: none !important; }

    /* ============ Menu button in the top bar ============ */
    #zm-menu-btn {
      display: inline-flex; align-items: center; justify-content: center;
      width: 40px; height: 40px; margin: 0 2px; border: none;
      background: transparent; cursor: pointer; border-radius: 50%;
      vertical-align: middle; flex: none; position: relative; z-index: 5;
      color: #5f6368;
    }
    #zm-menu-btn svg { width: 22px; height: 22px; fill: #5f6368; }
    #zm-menu-btn svg.zm-mascot { width: 26px; height: 26px; fill: none; }
    #zm-menu-btn:hover { background: rgba(60,64,67,.12); }
    html.zm-dark #zm-menu-btn svg { fill: #e8eaed; }
    html.zm-dark #zm-menu-btn svg.zm-mascot { fill: none; }

    /* ============ Settings panel ============ */
    .zm-panel-backdrop {
      position: fixed; inset: 0; z-index: 100000;
      background: rgba(32,33,36,.5);
      opacity: 0; pointer-events: none; transition: opacity .2s;
    }
    .zm-panel-backdrop.zm-open { opacity: 1; pointer-events: auto; }
    .zm-panel {
      position: fixed; top: 0; right: 0; bottom: 0; width: 410px; max-width: 92vw;
      background: #fff; z-index: 100001; color: #202124;
      box-shadow: -2px 0 16px rgba(0,0,0,.18);
      transform: translateX(100%); transition: transform .25s ease;
      display: flex; flex-direction: column;
      font-family: -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
      font-size: 13px;
    }
    html.zm-dark .zm-panel { background: #2d2f31; color: #e8eaed; }
    .zm-panel.zm-open { transform: none; }
    .zm-panel header {
      display: flex; align-items: center; gap: 10px; padding: 14px 20px;
      border-bottom: 1px solid var(--zm-border);
    }
    .zm-panel header .zm-logo { width: 26px; height: 26px; flex: none; }
    .zm-panel header h1 { font-size: 16px; margin: 0; flex: 1; font-weight: 500; }
    .zm-panel header button {
      border: none; background: none; font-size: 18px; cursor: pointer;
      color: inherit; padding: 4px 8px; line-height: 1; border-radius: 4px;
    }
    .zm-panel header button:hover { background: rgba(60,64,67,.12); }
    .zm-panel .zm-body { flex: 1; overflow-y: auto; padding: 4px 0 30px; }
    .zm-panel section { padding: 2px 20px; }
    .zm-panel h2 {
      font-size: 11px; text-transform: uppercase; letter-spacing: .8px;
      color: var(--zm-gray); margin: 16px 0 4px; font-weight: 600;
    }
    html.zm-dark .zm-panel h2 { color: #9aa0a6; }
    .zm-row {
      display: flex; align-items: center; justify-content: space-between;
      padding: 8px 0; border-bottom: 1px solid rgba(0,0,0,.06); gap: 12px;
    }
    html.zm-dark .zm-row { border-bottom-color: rgba(255,255,255,.08); }
    .zm-row .zm-label { flex: 1; }
    .zm-row .zm-desc { font-size: 11.5px; color: var(--zm-gray); margin-top: 2px; }
    html.zm-dark .zm-row .zm-desc { color: #9aa0a6; }
    .zm-switch {
      position: relative; width: 36px; height: 20px; border-radius: 20px;
      background: #dadce0; cursor: pointer; flex: none; border: none; padding: 0;
      transition: background .15s;
    }
    html.zm-dark .zm-switch { background: #5f6368; }
    .zm-switch::after {
      content: ""; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px;
      border-radius: 50%; background: #fff; transition: left .15s;
      box-shadow: 0 1px 2px rgba(0,0,0,.3);
    }
    .zm-switch[aria-checked="true"] { background: var(--zm-blue); }
    .zm-switch[aria-checked="true"]::after { left: 18px; }
    .zm-select, .zm-input {
      border: 1px solid rgba(0,0,0,.2); border-radius: 6px;
      padding: 4px 8px; font-size: 12.5px; background: transparent; color: inherit;
      max-width: 130px;
    }
    html.zm-dark .zm-select, html.zm-dark .zm-input { border-color: rgba(255,255,255,.25); }
    .zm-btn {
      border: 1px solid rgba(0,0,0,.2); border-radius: 16px;
      padding: 6px 14px; font-size: 12.5px; cursor: pointer; background: transparent;
      color: inherit;
    }
    html.zm-dark .zm-btn { border-color: rgba(255,255,255,.25); }
    .zm-btn:hover { background: rgba(60,64,67,.08); }
    .zm-panel footer {
      padding: 10px 20px; border-top: 1px solid var(--zm-border);
      display: flex; gap: 8px; align-items: center; justify-content: space-between;
      font-size: 11.5px; color: var(--zm-gray);
    }
    html.zm-dark .zm-panel footer { color: #9aa0a6; }
    .zm-panel footer .zm-actions { display: flex; gap: 6px; }

    /* ============ Tracker banner ============ */
    .zm-tracker-banner {
      display: flex; align-items: center; gap: 8px; padding: 6px 14px;
      background: #fef7e0; border: 1px solid #fdd663; border-radius: 8px;
      margin: 6px 0; font-size: 12px; color: #202124;
      font-family: Roboto, Arial, sans-serif;
    }
    .zm-tracker-banner a { color: #1a73e8; cursor: pointer; font-weight: 500; }
    html.zm-dark .zm-tracker-banner { background: #3c2f14; border-color: #5f4a15; color: #e8eaed; }

    /* ============ Header pills (Unsubscribe, Filter Sender, Copy MD) ============ */
    .zm-pill-row {
      display: inline-flex; align-items: center; gap: 6px; margin-left: 8px;
      vertical-align: middle; flex-wrap: nowrap;
    }
    .zm-unsub-pill, .zm-hdr-pill {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 2px 10px; border-radius: 14px; font-size: 11.5px; font-weight: 500;
      background: #fff; border: 1px solid #dadce0; color: #1a73e8;
      cursor: pointer; font-family: -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
      white-space: nowrap;
    }
    .zm-unsub-pill:hover, .zm-hdr-pill:hover { background: #f8f9fa; }
    html.zm-dark .zm-unsub-pill, html.zm-dark .zm-hdr-pill {
      background: #2d2f31; border-color: #5f6368; color: #8ab4f8;
    }
    html.zm-dark .zm-unsub-pill:hover, html.zm-dark .zm-hdr-pill:hover { background: #35363a; }

    /* ============ Anti-phishing link hover tooltip ============ */
    #zm-link-warn {
      position: fixed; z-index: 100020; pointer-events: none;
      max-width: 380px; padding: 8px 12px; border-radius: 8px;
      font-family: -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
      font-size: 12px; line-height: 1.4;
      background: #fff4e5; color: #4a2800; border: 1px solid #f59e0b;
      box-shadow: 0 4px 14px rgba(0,0,0,.22);
      word-break: break-all; display: none;
    }
    html.zm-dark #zm-link-warn {
      background: #3d2c0b; color: #fde68a; border-color: #b45309;
    }

    /* ============ Toast ============ */
    #zm-toast {
      position: fixed; bottom: 24px; left: 50%;
      transform: translateX(-50%) translateY(20px);
      background: #202124; color: #fff; padding: 10px 18px; border-radius: 8px;
      font-size: 13px; font-family: Roboto, Arial, sans-serif;
      box-shadow: 0 4px 12px rgba(0,0,0,.3); opacity: 0; pointer-events: none;
      transition: opacity .2s, transform .2s; z-index: 100010; max-width: 80vw;
    }
    #zm-toast.zm-show { opacity: 1; transform: translateX(-50%) translateY(0); }

    /* ============ Shortcuts overlay & Command Palette ============ */
    .zm-shortcut-overlay, .zm-cmd-overlay {
      position: fixed; inset: 0; z-index: 100005; background: rgba(32,33,36,.55);
      display: flex; align-items: center; justify-content: center;
    }
    .zm-cmd-overlay { align-items: flex-start; padding-top: 12vh; }
    .zm-shortcut-card {
      background: #fff; border-radius: 16px; padding: 24px 32px; max-width: 500px;
      max-height: 82vh; overflow: auto; box-shadow: 0 8px 32px rgba(0,0,0,.3);
      font-family: -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; color: #202124;
    }
    html.zm-dark .zm-shortcut-card { background: #2d2f31; color: #e8eaed; }
    .zm-shortcut-card h2 { font-size: 18px; margin: 0 0 16px; font-weight: 500; }
    .zm-shortcut-card table { border-collapse: collapse; width: 100%; }
    .zm-shortcut-card td { padding: 5px 0; font-size: 13px; }
    .zm-shortcut-card td:first-child { width: 165px; white-space: nowrap; }
    .zm-shortcut-card kbd, .zm-cmd-kbd {
      background: #f1f3f4; border: 1px solid #dadce0; border-bottom-width: 2px;
      border-radius: 4px; padding: 1px 6px; font-size: 11px; font-family: inherit;
    }
    html.zm-dark .zm-shortcut-card kbd, html.zm-dark .zm-cmd-kbd {
      background: #3c4043; border-color: #5f6368; color: #e8eaed;
    }
    .zm-cmd-card {
      width: 520px; max-width: 92vw; background: #fff; color: #202124;
      border-radius: 12px; overflow: hidden; box-shadow: 0 12px 36px rgba(0,0,0,.32);
      font-family: -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
    }
    html.zm-dark .zm-cmd-card { background: #2d2f31; color: #e8eaed; }
    .zm-cmd-input {
      width: 100%; box-sizing: border-box; border: none; outline: none;
      padding: 14px 18px; font-size: 14px; background: transparent; color: inherit;
      border-bottom: 1px solid var(--zm-border);
    }
    .zm-cmd-list { max-height: 360px; overflow-y: auto; padding: 6px 0; }
    .zm-cmd-item {
      display: flex; align-items: center; justify-content: space-between;
      padding: 9px 18px; font-size: 13px; cursor: pointer; gap: 12px;
    }
    .zm-cmd-item.zm-active, .zm-cmd-item:hover { background: var(--zm-selbg); }

    /* ============ Zen banner ============ */
    #zm-zen-banner {
      position: fixed; top: 12px; left: 50%; transform: translateX(-50%);
      background: #202124; color: #fff; padding: 8px 16px; border-radius: 20px;
      font-size: 12.5px; font-family: Roboto, Arial, sans-serif; z-index: 100000;
      display: flex; align-items: center; gap: 10px; box-shadow: 0 2px 10px rgba(0,0,0,.25);
    }
    #zm-zen-banner a { color: #8ab4f8; cursor: pointer; font-weight: 500; }

    /* ============ What's new toast ============ */
    .zm-whatsnew-toast {
      position: fixed; top: 66px; right: 16px; z-index: 100008;
      background: #fff; border: 1px solid #dadce0; border-radius: 12px;
      padding: 14px 18px; max-width: 340px; font-size: 13px;
      font-family: -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; color: #202124;
      box-shadow: 0 4px 16px rgba(0,0,0,.15);
    }
    html.zm-dark .zm-whatsnew-toast { background: #2d2f31; color: #e8eaed; border-color: #5f6368; }
    .zm-whatsnew-toast h3 { margin: 0 0 8px; font-size: 14px; font-weight: 500; }
    .zm-whatsnew-toast ul { margin: 0 0 10px; padding-left: 18px; }
    .zm-whatsnew-toast li { margin: 3px 0; }
    .zm-whatsnew-toast button {
      border: 1px solid #dadce0; background: #fff; border-radius: 14px;
      padding: 4px 12px; font-size: 12px; cursor: pointer;
    }

    /* ============ Basic HTML look (legacy mode) ============ */
    html.zm-master.zm-legacy .aeN .aim svg,
    html.zm-master.zm-legacy .aeN .TO svg { display: none !important; }
    html.zm-master.zm-legacy .aeN .aim a,
    html.zm-master.zm-legacy .aeN .TO a { color: var(--zm-link) !important; }
    html.zm-master.zm-legacy .aeN .aim,
    html.zm-master.zm-legacy .aeN .TO { min-height: 24px !important; }
    html.zm-master.zm-legacy .aeN .bsU {
      position: static !important; margin-left: 4px !important;
      color: var(--zm-gray) !important; font-weight: 400 !important;
    }
    html.zm-master.zm-legacy .aeN .bsU::before { content: "("; }
    html.zm-master.zm-legacy .aeN .bsU::after { content: ")"; }

    html.zm-master.zm-legacy .T-I-KE,
    html.zm-master.zm-legacy [role="button"][aria-label="Compose"] {
      background: none !important; border: none !important; box-shadow: none !important;
      height: auto !important; min-height: 0 !important; padding: 2px 0 !important;
      border-radius: 0 !important; font-size: 0 !important; text-transform: none !important;
    }
    html.zm-master.zm-legacy .T-I-KE::after,
    html.zm-master.zm-legacy [role="button"][aria-label="Compose"]::after {
      content: "Compose Mail"; font-size: 13px; color: var(--zm-link);
      text-decoration: underline; font-weight: 400;
    }
    html.zm-master.zm-legacy .T-I-KE svg,
    html.zm-master.zm-legacy [role="button"][aria-label="Compose"] svg,
    html.zm-master.zm-legacy .T-I-KE .T-I-J3 { display: none !important; }

    html.zm-master.zm-legacy .zA .yP,
    html.zm-master.zm-legacy .zA .zF { color: var(--zm-link) !important; }
    html.zm-master.zm-legacy .zA .y6 { color: var(--zm-link) !important; }
    html.zm-master.zm-legacy .zA .y2 { color: var(--zm-gray) !important; }
    html.zm-master.zm-legacy .zA .xW.xY span { color: var(--zm-link) !important; }
    html.zm-master.zm-legacy .zA.x7 { background: var(--zm-selbg) !important; }
    html.zm-master.zm-legacy .zA .oZ-jc,
    html.zm-master.zm-legacy .zA .apU,
    html.zm-master.zm-legacy .zA .apU [role="button"] { opacity: 1 !important; }

    .zm-actionbar {
      display: flex; align-items: center; flex-wrap: wrap; gap: 2px 4px;
      width: 100%; box-sizing: border-box;
      padding: 4px 12px; border-bottom: 1px solid var(--zm-row-border);
      background: transparent;
    }
    .zm-ab-btn {
      background: none; border: 1px solid transparent; color: var(--zm-link);
      cursor: pointer; font-size: 12px; padding: 3px 8px; border-radius: 3px;
      font-family: inherit; white-space: nowrap; text-decoration: none;
      flex: 0 0 auto;
    }
    .zm-ab-btn:hover {
      border-color: var(--zm-border);
      background: rgba(128,128,128,.10);
    }
    .zm-ab-sep { width: 1px; height: 16px; background: var(--zm-border); margin: 0 6px; }

    /* ============ Experimental Flash Preview & Atom Info Popup ============ */
    #zm-flash-overlay {
      position: fixed; inset: 0; z-index: 99990;
      display: flex; flex-direction: column;
      background: #f6f8fc; color: #202124;
      font-family: -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
      transition: opacity .22s ease;
    }
    html.zm-dark #zm-flash-overlay { background: #111112; color: #e8eaed; }
    #zm-flash-overlay.zm-flash-leaving { opacity: 0; pointer-events: none; }
    .zm-flash-topbar {
      display: flex; align-items: center; gap: 14px;
      height: 60px; padding: 0 18px; box-sizing: border-box; flex: none;
    }
    .zm-flash-left-brand {
      display: flex; align-items: center; gap: 10px;
      min-width: 196px; flex: none;
    }
    .zm-flash-burger {
      width: 20px; height: 20px; opacity: .68; fill: currentColor; flex: none;
    }
    .zm-flash-logo {
      width: 24px; height: 24px; flex: none;
    }
    .zm-flash-wordmark {
      font-size: 20px; font-weight: 500; letter-spacing: -.01em; opacity: .9;
    }
    .zm-flash-search {
      flex: 1; max-width: 680px; height: 42px;
      display: flex; align-items: center; gap: 10px;
      padding: 0 16px; border-radius: 24px;
      background: #eaf1fb; color: #5f6368; font-size: 14px;
      box-sizing: border-box;
    }
    html.zm-dark .zm-flash-search {
      background: #303134; color: #9aa0a6;
    }
    .zm-flash-search svg { width: 18px; height: 18px; fill: currentColor; opacity: .8; flex: none; }
    .zm-flash-top-actions {
      display: flex; align-items: center; gap: 8px; margin-left: auto; flex: none;
    }
    .zm-flash-pill {
      font-size: 11.5px; padding: 3px 9px; border-radius: 999px;
      background: rgba(26,115,232,.12); color: #1a73e8; font-weight: 500;
      white-space: nowrap;
    }
    html.zm-dark .zm-flash-pill {
      background: rgba(138,180,248,.16); color: #8ab4f8;
    }
    .zm-flash-link {
      background: none; border: none; color: var(--zm-link, #1a73e8);
      cursor: pointer; font-size: 12px; padding: 4px 6px; font-family: inherit;
      white-space: nowrap;
    }
    html.zm-dark .zm-flash-link { color: #8ab4f8; }
    .zm-flash-link:hover { text-decoration: underline; }
    .zm-flash-close {
      background: none; border: 1px solid rgba(128,128,128,.35);
      color: inherit; border-radius: 6px; padding: 5px 11px;
      cursor: pointer; font-size: 12px; font-family: inherit;
      white-space: nowrap;
    }
    .zm-flash-close:hover { background: rgba(128,128,128,.12); }
    .zm-flash-shell {
      display: flex; flex: 1; min-height: 0; padding: 0 14px 12px 0;
    }
    .zm-flash-nav {
      width: 224px; flex: none; padding: 4px 12px 14px 10px;
      box-sizing: border-box; display: flex; flex-direction: column; gap: 2px;
      overflow-y: auto;
    }
    .zm-flash-compose {
      display: inline-flex; align-items: center; gap: 10px;
      align-self: flex-start; margin: 2px 0 12px 2px;
      padding: 12px 20px; border-radius: 16px;
      background: #c2e7ff; color: #001d35; font-size: 13.5px; font-weight: 500;
      opacity: .72; user-select: none;
    }
    html.zm-dark .zm-flash-compose {
      background: #3c4043; color: #e8eaed; opacity: .78;
    }
    .zm-flash-compose svg { width: 18px; height: 18px; fill: currentColor; }
    .zm-flash-nav-item {
      display: flex; align-items: center; justify-content: space-between;
      padding: 6px 14px; border-radius: 0 16px 16px 0;
      font-size: 13px; color: inherit; opacity: .76; user-select: none;
    }
    .zm-flash-nav-item.active {
      background: #d3e3fd; color: #001d35; font-weight: 600; opacity: 1;
    }
    html.zm-dark .zm-flash-nav-item.active {
      background: #2f3b4c; color: #e8eaed;
    }
    .zm-flash-nav-count { font-size: 11.5px; font-weight: 600; opacity: .88; }
    .zm-flash-nav-note {
      margin-top: auto; padding: 10px 14px 12px; font-size: 11.5px; opacity: .55;
      line-height: 1.4;
    }
    .zm-flash-mainpane {
      flex: 1; min-width: 0; display: flex; flex-direction: column;
      background: #fff; border-radius: 16px; overflow: hidden;
      border: 1px solid rgba(128,128,128,.16);
    }
    html.zm-dark .zm-flash-mainpane {
      background: #1f1f21; border-color: rgba(255,255,255,.08);
    }
    .zm-flash-actionbar {
      display: flex; align-items: center; gap: 14px; flex-wrap: nowrap;
      padding: 7px 16px; font-size: 12.5px; overflow-x: auto;
      border-bottom: 1px solid rgba(128,128,128,.16);
      color: var(--zm-link, #1a73e8); opacity: .72; user-select: none;
    }
    html.zm-dark .zm-flash-actionbar { color: #8ab4f8; border-color: rgba(255,255,255,.08); }
    .zm-flash-ab-sep { width: 1px; height: 14px; background: rgba(128,128,128,.35); flex: none; }
    .zm-flash-ab-note {
      margin-left: auto; font-size: 11.5px; color: inherit; opacity: .78; white-space: nowrap;
    }
    .zm-flash-subbar {
      display: flex; align-items: center; gap: 12px;
      padding: 8px 16px; font-size: 12px; opacity: .74;
      border-bottom: 1px solid rgba(128,128,128,.12);
    }
    .zm-flash-section {
      display: flex; align-items: center; gap: 8px;
      padding: 9px 16px 6px; font-size: 13.5px; font-weight: 600;
    }
    .zm-flash-status { opacity: .75; font-size: 12px; }
    .zm-flash-list {
      width: 100%; overflow-y: auto; flex: 1; padding: 0 0 12px; box-sizing: border-box;
    }
    .zm-flash-row {
      display: grid; grid-template-columns: 18px 18px 175px 1fr auto;
      gap: 10px; align-items: center;
      padding: 7px 16px; border-bottom: 1px solid rgba(128,128,128,.14);
      font-size: 13px; text-decoration: none; color: inherit;
    }
    html.zm-dark .zm-flash-row { border-color: rgba(255,255,255,.07); }
    .zm-flash-row:hover { background: rgba(128,128,128,.09); }
    .zm-flash-row.unread .zm-flash-sender,
    .zm-flash-row.unread .zm-flash-subj,
    .zm-flash-row.unread .zm-flash-date { font-weight: 700; }
    .zm-flash-row.unread .zm-flash-sender,
    .zm-flash-row.unread .zm-flash-subj { color: #202124; }
    html.zm-dark .zm-flash-row.unread .zm-flash-sender,
    html.zm-dark .zm-flash-row.unread .zm-flash-subj { color: #f1f3f4; }
    .zm-flash-chk {
      width: 14px; height: 14px; border: 1.5px solid rgba(128,128,128,.55);
      border-radius: 2px; box-sizing: border-box; opacity: .75;
    }
    .zm-flash-star {
      width: 16px; height: 16px; stroke: rgba(128,128,128,.55);
      fill: none; opacity: .78; flex: none;
    }
    .zm-flash-star.starred {
      stroke: #f4b400; fill: #f4b400; opacity: .95;
    }
    .zm-flash-section-wrap + .zm-flash-section-wrap { margin-top: 8px; }
    .zm-flash-sender { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .zm-flash-main { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .zm-flash-snip { opacity: .66; font-weight: 400; }
    .zm-flash-date { font-size: 11.5px; opacity: .74; white-space: nowrap; }
    .zm-flash-badge {
      display: inline-block; font-size: 9.5px; font-weight: 700;
      padding: 1px 5px; border-radius: 3px; margin-right: 6px;
      background: rgba(26,115,232,.14); color: #1a73e8;
      vertical-align: middle; letter-spacing: .02em;
    }
    html.zm-dark .zm-flash-badge { background: rgba(138,180,248,.18); color: #8ab4f8; }
    .zm-flash-empty {
      padding: 40px 20px; text-align: center; opacity: .72; font-size: 13px;
    }
    @media (max-width: 780px) {
      .zm-flash-nav { display: none; }
      .zm-flash-left-brand { min-width: auto; }
      .zm-flash-search { display: none; }
      .zm-flash-shell { padding: 0 8px 8px; }
      .zm-flash-row { grid-template-columns: 18px 18px 115px 1fr auto; }
    }

    /* ============ Atom-Equal Live Controls (reuses exact Atom/Flash UI) ============ */
    .zm-flash-search-input {
      flex: 1; background: transparent; border: none; outline: none;
      color: inherit; font-size: 14px; font-family: inherit; min-width: 0;
    }
    .zm-flash-search-input::placeholder { color: inherit; opacity: .72; }
    .zm-flash-compose.interactive { cursor: pointer; opacity: 1; }
    .zm-flash-compose.interactive:hover { filter: brightness(.95); }
    html.zm-dark .zm-flash-compose.interactive:hover { filter: brightness(1.12); }
    .zm-flash-nav-item.interactive { cursor: pointer; border: none; background: transparent; width: 100%; text-align: left; font-family: inherit; }
    .zm-flash-nav-item.interactive:hover:not(.active) { background: rgba(128,128,128,.12); opacity: 1; }
    .zm-flash-actionbar.interactive { opacity: 1; }
    .zm-flash-ab-btn {
      background: none; border: none; color: inherit; font: inherit;
      cursor: pointer; padding: 3px 6px; border-radius: 4px;
    }
    .zm-flash-ab-btn:hover { background: rgba(128,128,128,.14); }
    .zm-flash-ab-btn:disabled { opacity: .45; cursor: default; background: none; }
    .zm-flash-chk {
      cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
      font-size: 11px; line-height: 1;
    }
    .zm-flash-chk.checked {
      background: #1a73e8; border-color: #1a73e8; color: #fff; opacity: 1;
    }
    html.zm-dark .zm-flash-chk.checked {
      background: #8ab4f8; border-color: #8ab4f8; color: #202124;
    }
    .zm-flash-row.selected { background: rgba(26,115,232,.12); }
    html.zm-dark .zm-flash-row.selected { background: rgba(138,180,248,.14); }
    .zm-flash-gear-btn {
      display: inline-flex; align-items: center; justify-content: center;
      width: 34px; height: 34px; border: none; border-radius: 50%;
      background: transparent; color: inherit; cursor: pointer; padding: 0;
    }
    .zm-flash-gear-btn:hover { background: rgba(128,128,128,.16); }
    .zm-flash-gear-btn svg { width: 20px; height: 20px; }
    .zm-flash-gear-btn svg.zm-mascot { width: 24px; height: 24px; }
    .zm-flash-burger-btn {
      display: inline-flex; align-items: center; justify-content: center;
      width: 36px; height: 36px; border: none; border-radius: 50%;
      background: transparent; color: inherit; cursor: pointer; padding: 0; flex: none;
    }
    .zm-flash-burger-btn:hover { background: rgba(128,128,128,.16); }
    #zm-flash-overlay.zm-nav-collapsed .zm-flash-nav { display: none; }
    #zm-flash-overlay.zm-nav-collapsed .zm-flash-shell { padding-left: 14px; }
    .zm-flash-pager {
      margin-left: auto; display: inline-flex; align-items: center; gap: 6px;
      font-size: 12px; opacity: .88;
    }
    .zm-flash-pager-btn {
      width: 26px; height: 26px; border: none; border-radius: 50%;
      background: transparent; color: inherit; cursor: pointer;
      display: inline-flex; align-items: center; justify-content: center;
      font-size: 14px; padding: 0;
    }
    .zm-flash-pager-btn:hover:not(:disabled) { background: rgba(128,128,128,.18); }
    .zm-flash-pager-btn:disabled { opacity: .35; cursor: default; }
    .zm-flash-thread-head {
      display: flex; align-items: center; gap: 10px;
      padding: 12px 18px 10px; border-bottom: 1px solid rgba(128,128,128,.14);
    }
    .zm-flash-back-btn {
      background: none; border: 1px solid rgba(128,128,128,.32); color: inherit;
      border-radius: 6px; padding: 4px 10px; cursor: pointer;
      font-size: 12px; font-family: inherit; white-space: nowrap;
    }
    .zm-flash-back-btn:hover { background: rgba(128,128,128,.14); }
    .zm-flash-thread-subj {
      font-size: 18px; font-weight: 500; margin: 0; line-height: 1.3; flex: 1;
    }
    .zm-flash-msg {
      padding: 16px 20px; border-bottom: 1px solid rgba(128,128,128,.14);
    }
    .zm-flash-msg-meta {
      display: flex; align-items: baseline; gap: 8px; margin-bottom: 10px; flex-wrap: wrap;
    }
    .zm-flash-msg-sender { font-weight: 600; font-size: 13.5px; }
    .zm-flash-msg-email { font-size: 12px; opacity: .66; }
    .zm-flash-msg-date { margin-left: auto; font-size: 12px; opacity: .7; white-space: nowrap; }
    .zm-flash-msg-body {
      font-size: 13.5px; line-height: 1.55; max-width: var(--zm-msg-w, 850px);
      overflow-x: auto; word-break: break-word;
    }
    .zm-flash-msg-body img { max-width: 100%; height: auto; }
    .zm-flash-msg-body a { color: var(--zm-link, #1a73e8); }
    html.zm-dark .zm-flash-msg-body a { color: #8ab4f8; }
    .zm-flash-star { cursor: pointer; }
    .zm-flash-star:hover { stroke: #f4b400; opacity: 1; }
    .zm-flash-reply-box {
      padding: 14px 20px 22px; display: flex; flex-direction: column; gap: 8px;
    }
    .zm-flash-reply-ta {
      width: 100%; min-height: 92px; box-sizing: border-box;
      border: 1px solid rgba(128,128,128,.35); border-radius: 10px;
      background: transparent; color: inherit; font-family: inherit;
      font-size: 13.5px; padding: 10px 12px; resize: vertical; outline: none;
    }
    .zm-flash-reply-ta:focus { border-color: #1a73e8; }
    html.zm-dark .zm-flash-reply-ta:focus { border-color: #8ab4f8; }
    .zm-flash-reply-bar {
      display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
    }
    .zm-flash-send-btn {
      background: #1a73e8; color: #fff; border: none; border-radius: 16px;
      padding: 7px 18px; font-size: 13px; font-weight: 500;
      cursor: pointer; font-family: inherit;
    }
    html.zm-dark .zm-flash-send-btn { background: #8ab4f8; color: #202124; }
    .zm-flash-send-btn:hover { filter: brightness(.94); }
    .zm-flash-send-btn:disabled { opacity: .5; cursor: default; }

    /* ============ Clean Print View ============ */
    @media print {
      html.zm-master.zm-clean-print #gb,
      html.zm-master.zm-clean-print .aeN,
      html.zm-master.zm-clean-print .G-atb,
      html.zm-master.zm-clean-print .zm-actionbar,
      html.zm-master.zm-clean-print .zm-tracker-banner,
      html.zm-master.zm-clean-print .zm-pill-row,
      html.zm-master.zm-clean-print .zm-quote-toggle,
      html.zm-master.zm-clean-print #zm-menu-btn,
      html.zm-master.zm-clean-print #zm-toast,
      html.zm-master.zm-clean-print #zm-zen-banner,
      html.zm-master.zm-clean-print img[src*="logo_gmail"],
      html.zm-master.zm-clean-print .bodycontainer > table:first-child { display: none !important; }
    }
  `;


  /* =====================================================================
   * 5. TAGGING & DOM PASSES
   * ===================================================================== */

  const geminiAriaSweep = () => {
    if (!pref.hideGemini || !pref.master) return;
    const scoped = [
      ...$$("#gb [aria-label*='Gemini' i]"),
      ...$$("#gb [data-tooltip*='Gemini' i]"),
      ...$$("div[role='banner'] [aria-label*='Gemini' i]"),
      ...$$(".aAU [aria-label*='Gemini' i]"),
      ...$$("button[aria-label='Try Gemini']"),
    ];
    scoped.forEach((node) => {
      if (node.closest(".zm-panel, .zm-cmd-card")) return;
      if (!node.querySelector("input, textarea, [role='searchbox']")) {
        node.classList.add("zm-gemini-hidden");
      }
    });
  };

  const upgradeSweep = () => {
    if (!pref.hideAppBar || !pref.master) return;
    $$("#gb a, #gb button, #gb div[role='button']").forEach((node) => {
      const text = (node.textContent || "").trim();
      if (text === "Upgrade" || text === "Upgrade storage") {
        node.classList.add("zm-appbar-hidden");
      }
    });
  };

  const cleanupSweep = () => {
    geminiAriaSweep();
    upgradeSweep();
  };

  const promoPass = () => {
    if (!pref.hidePromos || !pref.master) return;
    $$(".zA").forEach((row) => {
      const chips = $$(".at", row).map((c) => c.textContent.trim()).join(" ");
      if (/promotions/i.test(chips)) row.setAttribute("data-zm-promo", "1");
      else if (row.hasAttribute("data-zm-promo")) row.removeAttribute("data-zm-promo");
    });
  };

  const AD_BADGE_WORDS = /^(ad|ads|sponsored|an[uú]ncio|an[uú]ncios|patrocinado|gesponsert|anzeige|sponsoris[eé]|sponsorlu|gesponsord|sponzorov[aá]no|szponzor[aá]lt|спонсор|реклама|赞助|廣告|スポンサー|광고|sponsrad)$/i;

  const adPass = () => {
    if (!pref.hideAds || !pref.master) return;
    $$(".zA").forEach((row) => {
      if (row.hasAttribute("data-zm-ad")) return;
      const badge =
        $(".FFM8Yd:not(:empty)", row) ||
        $(".ast:not(:empty)", row) ||
        $("span[data-is-advertisement]", row);
      if (badge) {
        row.setAttribute("data-zm-ad", "1");
        return;
      }
      const spans = $$(".yW span, .bA4 span, .y6 span", row);
      for (const s of spans) {
        const t = (s.textContent || "").trim();
        if (t && t.length <= 12 && AD_BADGE_WORDS.test(t)) {
          row.setAttribute("data-zm-ad", "1");
          return;
        }
      }
    });
  };

  const untagAds = () => {
    $$("[data-zm-ad]").forEach((row) => row.removeAttribute("data-zm-ad"));
  };

  /* ---------- List enhancements ---------- */

  const senderEmailPass = () => {
    if (!pref.showSenderEmail || !pref.master) return;
    $$(".zA").forEach((row) => {
      if ($(".zm-sender-email", row)) return;
      const sender = $(".yP[email], .zF[email]", row);
      if (!sender) return;
      const email = (sender.getAttribute("email") || "").trim();
      if (!email || !email.includes("@")) return;
      if ((sender.textContent || "").includes(email)) return;
      const host = sender.parentElement || row;
      const badge = el("span", "zm-sender-email", "<" + email + ">");
      badge.title = "Click to copy · Alt+click to search from " + email;
      badge.addEventListener("click", (e) => {
        e.stopPropagation();
        e.preventDefault();
        if (e.altKey) {
          location.hash = "#search/" + encodeURIComponent("from:(" + email + ")");
          toast("Searching from " + email);
        } else {
          copyText(email).then((ok) => toast(ok ? "Copied " + email : "Copy failed"));
        }
      });
      host.appendChild(badge);
    });
  };

  const OTP_PATTERNS = [
    /(?:verification|security|sign[- ]?in|login|one[- ]?time|2fa|auth(?:entication)?|confirmation)?\s*(?:code|otp|passcode|pin)\s*(?:is|:|-|–)?\s*(\d{4,8})\b/i,
    /\b(\d{4,8})\s+is\s+your\s+(?:verification|security|sign[- ]?in|login|one[- ]?time|access)?\s*(?:code|otp|passcode|pin)\b/i,
  ];

  const extractOtp = (text) => {
    if (!text) return null;
    for (const re of OTP_PATTERNS) {
      const m = text.match(re);
      if (m && m[1]) return m[1];
    }
    return null;
  };

  const otpPass = () => {
    if (!pref.otpQuickCopy || !pref.master) {
      $$(".zm-otp-chip").forEach((n) => n.remove());
      return;
    }
    $$(".zA").forEach((row) => {
      if (row.hasAttribute("data-zm-otp-checked")) return;
      row.setAttribute("data-zm-otp-checked", "1");
      const subj = ($(".y6", row)?.textContent || "");
      const snip = ($(".y2", row)?.textContent || "");
      const code = extractOtp(subj + " " + snip);
      if (!code) return;
      const host = $(".y6", row) || $(".xT", row);
      if (!host) return;
      const chip = el("button", "zm-otp-chip", "Copy " + code);
      chip.type = "button";
      chip.title = "Copy verification code " + code;
      chip.addEventListener("click", (e) => {
        e.stopPropagation();
        e.preventDefault();
        copyText(code).then((ok) => toast(ok ? "Copied code " + code : "Copy failed"));
      });
      host.appendChild(chip);
    });
  };

  const fullDatePass = () => {
    $$(".zA .xW.xY span").forEach((s) => {
      const title = s.getAttribute("title") || "";
      if (pref.fullDate && pref.master) {
        if (title && s.dataset.zmTitle !== title) {
          if (!s.dataset.zmOrig) s.dataset.zmOrig = s.textContent;
          s.dataset.zmTitle = title;
          s.textContent = title;
        }
      } else if (s.dataset.zmOrig) {
        s.textContent = s.dataset.zmOrig;
        delete s.dataset.zmOrig;
        delete s.dataset.zmTitle;
      }
    });
  };

  /* ---------- Legacy toolbar labels ---------- */

  const TOOLBAR_LABELS = [
    { aria: "archive", text: "Archive" },
    { aria: "report spam", text: "Spam" },
    { aria: "delete", text: "Delete" },
    { aria: "mark as read", text: "Read" },
    { aria: "mark as unread", text: "Unread" },
    { aria: "snooze", text: "Snooze" },
  ];

  const ariaOf = (btn) =>
    ((btn.getAttribute("aria-label") || btn.getAttribute("data-tooltip") || btn.getAttribute("title") || "")
      .trim().toLowerCase());

  const isVisible = (node) => {
    if (!node || !node.isConnected) return false;
    const r = node.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  const getToolbars = () => $$(".G-atb, [gh='tm'], [gh='mtb']");

  const toolbarLabelsPass = () => {
    // Handled by pure CSS ::after rules so labels survive Gmail SPA swaps
    // in both list view and conversation view ([gh="mtb"]). Remove any stale JS spans.
    $$(".zm-tb-label").forEach((n) => n.remove());
  };

  /* ---------- Always-visible text action bar ---------- */

  const ACTION_BUTTONS = [
    { text: "Archive", aria: "archive" },
    { text: "Report spam", aria: "report spam" },
    { text: "Delete", aria: "delete" },
    { sep: true },
    { text: "Mark read", aria: "mark as read" },
    { text: "Mark unread", aria: "mark as unread" },
    { text: "Snooze", aria: "snooze" },
    { sep: true },
    { text: "Refresh", aria: "refresh" },
  ];

  const toggleInboxHidden = () => {
    state.inboxHidden = !state.inboxHidden;
    saveState();
    applyPrefsToClasses();
    scheduleSweep();
    toast(state.inboxHidden ? "Inbox hidden" : "Inbox visible");
  };

  const actionBarPass = () => {
    const bars = getToolbars();
    const visibleBar = bars.find(isVisible) || bars[0];
    const inConversation = !!$("[role='main'] .iY");
    const existingList = $$(".zm-actionbar");
    if (!pref.actionBar || !pref.legacyMode || !pref.master || inConversation || !visibleBar || !visibleBar.parentElement) {
      existingList.forEach((n) => n.remove());
      return;
    }
    const existing = existingList[0];
    // Ensure only one bar and that it sits as a full-width sibling ABOVE the visible toolbar
    if (existingList.length > 1) {
      existingList.slice(1).forEach((n) => n.remove());
    }
    if (existing) {
      if (existing.nextElementSibling !== visibleBar) {
        visibleBar.parentElement.insertBefore(existing, visibleBar);
      }
      const toggleBtn = $(".zm-ab-inbox-toggle", existing);
      if (pref.hideInboxButton && !toggleBtn) {
        const sep = el("span", "zm-ab-sep");
        const b = el("button", "zm-ab-btn zm-ab-inbox-toggle", state.inboxHidden ? "Show Inbox" : "Hide Inbox");
        b.type = "button";
        b.addEventListener("click", toggleInboxHidden);
        existing.appendChild(sep);
        existing.appendChild(b);
      } else if (toggleBtn) {
        if (!pref.hideInboxButton) toggleBtn.remove();
        else toggleBtn.textContent = state.inboxHidden ? "Show Inbox" : "Hide Inbox";
      }
      return;
    }
    const wrap = el("div", "zm-actionbar");
    ACTION_BUTTONS.forEach((item) => {
      if (item.sep) {
        wrap.appendChild(el("span", "zm-ab-sep"));
        return;
      }
      const btn = el("button", "zm-ab-btn", item.text);
      btn.type = "button";
      btn.addEventListener("click", () => {
        const curBar = getToolbars().find(isVisible) || visibleBar;
        const real = $$("[role='button'][aria-label], [role='button'][data-tooltip], [role='button'][title]", curBar)
          .find((b) => ariaOf(b).startsWith(item.aria));
        if (real) clickButton(real);
        else if (item.aria === "refresh") toast("Refresh button not found — Gmail may have moved it");
        else toast("Select conversations first (tick their checkboxes)");
      });
      wrap.appendChild(btn);
    });
    if (pref.hideInboxButton) {
      wrap.appendChild(el("span", "zm-ab-sep"));
      const b = el("button", "zm-ab-btn zm-ab-inbox-toggle", state.inboxHidden ? "Show Inbox" : "Hide Inbox");
      b.type = "button";
      b.addEventListener("click", toggleInboxHidden);
      wrap.appendChild(b);
    }
    visibleBar.parentElement.insertBefore(wrap, visibleBar);
  };

  const inboxPlaceholderPass = () => {
    const main = $("[role='main']");
    if (!main) return;
    const inConv = !!$(".iY", main);
    let ph = $(".zm-inbox-placeholder", main);
    if (!pref.hideInboxButton || !state.inboxHidden || !pref.master || inConv) {
      if (ph) ph.remove();
      return;
    }
    if (ph) return;
    ph = el("div", "zm-inbox-placeholder", "Inbox is hidden so you can focus.");
    const btn = el("button", "zm-btn", "Show Inbox");
    btn.type = "button";
    btn.addEventListener("click", toggleInboxHidden);
    ph.appendChild(document.createElement("br"));
    ph.appendChild(btn);
    main.appendChild(ph);
  };

  /* ---------- Rectangular search bar ---------- */

  const searchPass = () => {
    if (!pref.legacyMode || !pref.master) {
      $$("[data-zm-search]").forEach((n) => {
        n.removeAttribute("data-zm-search");
        ["border-radius", "box-shadow", "border", "background-color"]
          .forEach((p) => n.style.removeProperty(p));
      });
      return;
    }
    const q = $("input[name='q']") || $("textarea[name='q']");
    if (!q) return;
    let node = q.parentElement;
    let pill = null;
    for (let hops = 0; node && hops < 6; hops += 1) {
      const r = parseFloat(getComputedStyle(node).borderRadius) || 0;
      if (r >= 8) { pill = node; break; }
      node = node.parentElement;
    }
    if (!pill || pill.hasAttribute("data-zm-search")) return;
    pill.setAttribute("data-zm-search", "1");
    pill.style.borderRadius = "2px";
    pill.style.boxShadow = "none";
    pill.style.border = "1px solid rgba(128,128,128,.55)";
  };

  /* ---------- Attachments on top ---------- */

  const attachmentsOnTopPass = (conv) => {
    if (!pref.attachmentsOnTop || !pref.master) return;
    $$(".gs", conv).forEach((msg) => {
      const att = $(".hq", msg);
      const body = $(".ii.gt", msg);
      if (!att || !body || att.hasAttribute("data-zm-att-top")) return;
      if (body.parentElement === att.parentElement && body.compareDocumentPosition(att) & Node.DOCUMENT_POSITION_FOLLOWING) {
        att.setAttribute("data-zm-att-top", "1");
        body.parentElement.insertBefore(att, body);
      }
    });
  };

  /* ---------- Collapsible quoted text ---------- */

  const collapseQuotesPass = (conv) => {
    if (!pref.collapseQuotes || !pref.master) {
      $$(".zm-quote-toggle").forEach((b) => b.remove());
      $$(".zm-quote-hidden").forEach((q) => q.classList.remove("zm-quote-hidden"));
      return;
    }
    $$(".a3s", conv).forEach((body) => {
      const quotes = $$(".gmail_quote, blockquote", body).filter((q) => !q.parentElement.closest(".gmail_quote, blockquote"));
      quotes.forEach((q) => {
        if (q.hasAttribute("data-zm-quote-init")) return;
        q.setAttribute("data-zm-quote-init", "1");
        q.classList.add("zm-quote-hidden");
        const btn = el("button", "zm-quote-toggle", "Show quoted text");
        btn.type = "button";
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const hidden = q.classList.toggle("zm-quote-hidden");
          btn.textContent = hidden ? "Show quoted text" : "Hide quoted text";
        });
        q.parentElement.insertBefore(btn, q);
      });
    });
  };


  /* =====================================================================
   * 6. TRACKER BLOCKING
   * ===================================================================== */

  const TRACKER_HOSTS = [
    /(^|\.)demdex\.net$/i,
    /(^|\.)toutapp\.com$/i,
    /(^|\.)track\.sp\.actionkit\.com$/i,
    /(^|\.)t\.info\.adobesystems\.com$/i,
    /(^|\.)mlctrk\.com$/i,
    /(^|\.)mdstun\.com$/i,
    /(^|\.)stats\.mail\.ru$/i,
    /(^|\.)counter\.mail\.ru$/i,
    /(^|\.)wl\.substack\.com$/i,
    /(^|\.)email\.sparkpost\.com$/i,
    /(^|\.)links\.mlsend\d*\.com$/i,
    /(^|\.)click\.mail\.iqvia\.com$/i,
    /(^|\.)trk\.klclick\d*\.com$/i,
    /(^|\.)track\.customer\.io$/i,
    /(^|\.)email\.mg\./i,
    /(^|\.)mailtrack\.io$/i,
    /(^|\.)yesware\.com$/i,
    /(^|\.)streak\.com$/i,
    /(^|\.)mixmax\.com$/i,
    /(^|\.)hubspotemail\.net$/i,
    /(^|\.)list-manage\.com$/i,
    /^trk\d*\./i,
    /^tracks?\./i,
    /^pixel\./i,
    /^open\./i,
    /^click\.mail\./i,
    /^mail\.zcsua\.net$/i,
  ];

  const TRACKER_PATHS = [
    /\/lt\.php\?.*l=open/i,
    /\/open\.aspx/i,
    /\/track\/open/i,
    /\/wf\/open\?upn/i,
    /\/ss\/o\?/i,
    /servlet\/servlet\.ImageServer\?oid/i,
    /\/on\.jsp\?ts=/i,
    /\/track\/click/i,
  ];

  const SPACER_RE = /\/(spacer|blank|trans|1x1|clear|empty)\.gif(\?|$)/i;
  const GOOGLE_RE = /(^|\.)google\.com$/i;
  const GSTATIC_RE = /(^|\.)gstatic\.com$/i;
  const GUC_RE = /(^|\.)googleusercontent\.com$/i;
  const PROXY_RE = /\/proxy\//i;

  const matchesTracker = (u) => {
    if (SPACER_RE.test(u.pathname)) return false;
    if (TRACKER_HOSTS.some((re) => re.test(u.hostname))) return true;
    return TRACKER_PATHS.some((re) => re.test(u.pathname + u.search));
  };

  const isTrackerUrl = (url) => {
    if (!url || typeof url !== "string") return false;
    if (!/^https?:/i.test(url)) return false;
    try {
      const u = new URL(url, typeof location !== "undefined" ? location.href : undefined);
      if (GUC_RE.test(u.hostname) && PROXY_RE.test(u.pathname)) {
        if (u.hash && u.hash.startsWith("#http")) {
          try { return matchesTracker(new URL(u.hash.slice(1))); } catch { /* fall through */ }
        }
        let decoded = "";
        try { decoded = decodeURIComponent(u.pathname); } catch { decoded = u.pathname; }
        const inner = decoded.match(/https?:\/\/[^\s"'<>]+/);
        if (inner) {
          try { return matchesTracker(new URL(inner[0])); } catch { /* invalid URL */ }
        }
        return false;
      }
      if (GOOGLE_RE.test(u.hostname) || GSTATIC_RE.test(u.hostname) || GUC_RE.test(u.hostname)) {
        return false;
      }
      return matchesTracker(u);
    } catch {
      return false;
    }
  };

  const hookImageSrc = () => {
    try {
      const w = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
      const proto = w.HTMLImageElement.prototype;
      const desc = Object.getOwnPropertyDescriptor(proto, "src");
      if (!desc || !desc.configurable || !desc.set) return;
      Object.defineProperty(proto, "src", {
        configurable: true,
        enumerable: desc.enumerable,
        get() { return desc.get.call(this); },
        set(v) {
          try {
            const url = String(v);
            if (
              pref.blockTrackers &&
              pref.master &&
              !this.hasAttribute("data-zm-allow") &&
              isTrackerUrl(url)
            ) {
              try { this.setAttribute("data-zm-blocked", url); } catch { /* ignore */ }
              return desc.set.call(this, BLANK_PIXEL);
            }
          } catch { /* never break image loading */ }
          return desc.set.call(this, v);
        },
      });
      log("image src hook installed");
    } catch (e) {
      warn("image src hook failed, falling back to DOM scan", e);
    }
  };

  const scanImages = (root) => {
    if (!pref.blockTrackers || !pref.master) return;
    $$("img", root).forEach((img) => {
      if (img.hasAttribute("data-zm-allow")) return;
      if (img.hasAttribute("data-zm-blocked")) {
        if (img.srcset) img.removeAttribute("srcset");
        return;
      }
      const src = img.currentSrc || img.src || "";
      if (isTrackerUrl(src)) {
        img.setAttribute("data-zm-blocked", src);
        img.removeAttribute("srcset");
        img.src = BLANK_PIXEL;
      }
    });
    $$('[style*="background-image"]', root).forEach((node) => {
      if (node.hasAttribute("data-zm-allow") || node.hasAttribute("data-zm-blocked-bg")) return;
      const m = (node.getAttribute("style") || "").match(/url\(["']?(https?:[^"')]+)["']?\)/);
      if (m && isTrackerUrl(m[1])) {
        node.setAttribute("data-zm-blocked-bg", m[1]);
        node.style.backgroundImage = "none";
      }
    });
  };

  const trackerBanner = {
    decorate(conv) {
      if (!pref.showTrackerCount || !pref.blockTrackers || !pref.master) return;
      $$("div[role='list'] .gs", conv).forEach((msg) => {
        const imgs = $$("[data-zm-blocked]", msg).length;
        const bgs = $$("[data-zm-blocked-bg]", msg).length;
        const total = imgs + bgs;
        if (total === 0) return;
        let banner = $(".zm-tracker-banner", msg);
        if (banner) {
          if (banner.dataset.zmCount !== String(total)) {
            banner.dataset.zmCount = String(total);
            const label = banner.firstChild;
            if (label) {
              label.textContent = "\uD83D\uDEE1 " + total + " tracker" + (total > 1 ? "s" : "") + " blocked \u00B7 ";
            }
          }
          return;
        }
        banner = el("div", "zm-tracker-banner");
        banner.dataset.zmCount = String(total);
        banner.appendChild(
          document.createTextNode("\uD83D\uDEE1 " + total + " tracker" + (total > 1 ? "s" : "") + " blocked \u00B7 ")
        );
        const show = el("a", null, "show images");
        show.setAttribute("data-zm-action", "show");
        show.addEventListener("click", () => {
          $$("[data-zm-blocked]", msg).forEach((img) => {
            const orig = img.getAttribute("data-zm-blocked");
            img.setAttribute("data-zm-allow", "1");
            img.removeAttribute("data-zm-blocked");
            if (orig) img.src = orig;
          });
          $$("[data-zm-blocked-bg]", msg).forEach((node) => {
            const orig = node.getAttribute("data-zm-blocked-bg");
            node.setAttribute("data-zm-allow", "1");
            node.removeAttribute("data-zm-blocked-bg");
            if (orig) node.style.backgroundImage = "url('" + orig + "')";
          });
          banner.remove();
        });
        banner.appendChild(show);
        const host = $(".gE", msg) || msg;
        host.insertBefore(banner, host.firstChild);
      });
    },
  };


  /* =====================================================================
   * 7. LINK CLEANER, REDIRECT UNWRAPPER, ANTI-PHISHING & HEADER PILLS
   * ===================================================================== */

  const TRACKING_PARAMS = [
    "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
    "utm_name", "utm_id", "utm_cid", "utm_reader", "utm_social", "utm_source_platform",
    "fbclid", "gclid", "gbraid", "wbraid", "msclkid", "dclid", "mc_cid", "mc_eid",
    "igshid", "igsh", "mkt_tok", "yclid", "twclid", "ttclid", "li_fat_id",
    "_hsenc", "_hsmi", "vero_id", "spm", "scm", "spm_idz",
    "share_level", "sub_scene", "share_medium", "share_source", "share_tag",
  ];

  const REDIRECT_PARAM_NAMES = ["q", "url", "u", "redirect", "redirect_url", "dest", "destination", "target", "to"];

  const SHORTENER_HOSTS = new Set([
    "bit.ly", "tinyurl.com", "t.co", "ow.ly", "goo.gl", "is.gd",
    "rebrand.ly", "cutt.ly", "rb.gy", "shorturl.at", "buff.ly", "tiny.cc",
  ]);

  const unwrapUrl = (url, depth = 0) => {
    if (!url || typeof url !== "string" || depth > 3) return url;
    if (!/^https?:/i.test(url)) return url;
    try {
      const u = new URL(url);
      const isGoogleRedirect = GOOGLE_RE.test(u.hostname) && u.pathname === "/url";
      if (isGoogleRedirect) {
        const target = u.searchParams.get("q") || u.searchParams.get("url");
        if (target && /^https?:\/\//i.test(target)) return unwrapUrl(target, depth + 1);
      }
      if (/(^|\.)(safelinks\.protection\.outlook\.com|urldefense\.proofpoint\.com|click\.|links?\.)/i.test(u.hostname)) {
        for (const p of REDIRECT_PARAM_NAMES) {
          const val = u.searchParams.get(p);
          if (val && /^https?:\/\//i.test(val)) return unwrapUrl(val, depth + 1);
        }
      }
      return url;
    } catch {
      return url;
    }
  };

  const cleanUrl = (url) => {
    try {
      if (!url || typeof url !== "string") return url;
      if (!/^https?:/i.test(url)) return url;
      let current = pref.unwrapRedirects ? unwrapUrl(url) : url;
      const u = new URL(current);
      let changed = current !== url;
      if (pref.cleanLinks) {
        TRACKING_PARAMS.forEach((p) => {
          if (u.searchParams.has(p)) {
            u.searchParams.delete(p);
            changed = true;
          }
        });
      }
      return changed ? u.href : url;
    } catch {
      return url;
    }
  };

  const cleanLinksIn = (root) => {
    if ((!pref.cleanLinks && !pref.unwrapRedirects) || !pref.master) return;
    $$("a[href^='http']", root).forEach((a) => {
      const cleaned = cleanUrl(a.href);
      if (cleaned !== a.href) a.href = cleaned;
    });
  };

  const initCopyCleaner = () => {
    document.addEventListener("copy", (e) => {
      if (!pref.autoCleanOnCopy || !pref.master) return;
      try {
        const text = window.getSelection ? String(window.getSelection()) : "";
        if (!text || !/https?:\/\//.test(text)) return;
        const cleaned = text.replace(/https?:\/\/[^\s<>"']+/g, (m) => cleanUrl(m));
        if (cleaned !== text && e.clipboardData) {
          e.clipboardData.setData("text/plain", cleaned);
        }
      } catch { /* ignore */ }
    });
  };

  /* ---------- Anti-phishing link hover warning ---------- */

  const initLinkHoverCheck = () => {
    let tip = null;
    const ensureTip = () => {
      if (!tip || !tip.isConnected) {
        tip = el("div");
        tip.id = "zm-link-warn";
        (document.body || document.documentElement).appendChild(tip);
      }
      return tip;
    };

    const hideTip = () => { if (tip) tip.style.display = "none"; };

    document.addEventListener("pointerover", (e) => {
      if (!pref.linkMismatchWarn || !pref.master) return;
      const a = e.target && typeof e.target.closest === "function" ? e.target.closest(".a3s a[href^='http'], .ii.gt a[href^='http']") : null;
      if (!a) return;
      try {
        const realUrl = new URL(cleanUrl(a.href));
        const host = realUrl.hostname.toLowerCase();
        const reasons = [];

        if (host.includes("xn--")) reasons.push("Punycode/IDN domain (possible lookalike)");
        if (SHORTENER_HOSTS.has(host)) reasons.push("Shortened URL hides final destination");

        const visible = (a.textContent || "").trim();
        const domainMatch = visible.match(/^(?:https?:\/\/)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?:\/|$|\s)/i);
        if (domainMatch && domainMatch[1]) {
          const claimedBase = getBaseDomain(domainMatch[1]);
          const realBase = getBaseDomain(host);
          if (claimedBase && realBase && claimedBase !== realBase) {
            reasons.push("Text says " + domainMatch[1] + " \u2192 actually goes to " + host);
          }
        }

        if (reasons.length === 0) { hideTip(); return; }
        const t = ensureTip();
        t.textContent = "\u26A0 " + reasons.join(" \u00B7 ") + " (" + realUrl.href + ")";
        t.style.display = "block";
        const rect = a.getBoundingClientRect();
        t.style.left = Math.min(window.innerWidth - 390, Math.max(8, rect.left)) + "px";
        t.style.top = Math.max(8, rect.bottom + 6) + "px";
      } catch {
        hideTip();
      }
    });

    document.addEventListener("pointerout", (e) => {
      if (e.target && typeof e.target.closest === "function" && e.target.closest("a[href^='http']")) {
        hideTip();
      }
    });
    window.addEventListener("scroll", hideTip, true);
  };

  /* ---------- Conversation Header Pills: Unsubscribe, Filter Sender, Copy MD ---------- */

  const NATIVE_UNSUB_SELS = [
    ".iw .Ca",
    'div[data-tooltip="Unsubscribe"]',
    'div[role="button"][aria-label*="Unsubscribe"]',
  ];

  const getActiveSenderEmail = (conv) => {
    const scope = conv || $("[role='main'] .iY");
    if (scope) {
      const s = $(".gD[email]", scope) || $("[email]", scope);
      if (s && s.getAttribute("email")) return s.getAttribute("email").trim();
    }
    const checked = $$(".zA").filter((r) => $("[role='checkbox'][aria-checked='true']", r));
    if (checked.length > 0) {
      const s = $(".yP[email], .zF[email]", checked[0]);
      if (s && s.getAttribute("email")) return s.getAttribute("email").trim();
    }
    return "";
  };

  const filterByCurrentSender = () => {
    const addr = getActiveSenderEmail();
    if (!addr) {
      toast("Open a conversation or select a row first");
      return;
    }
    location.hash = "#search/" + encodeURIComponent("from:(" + addr + ")");
    toast("Filtering from " + addr);
  };

  const triggerUnsubscribe = () => {
    const conv = $("[role='main'] .iY");
    if (!conv) { toast("Open a conversation first"); return; }
    for (const sel of NATIVE_UNSUB_SELS) {
      const n = $(sel, conv);
      if (n) {
        clickButton(n);
        toast("Opening Gmail's unsubscribe\u2026");
        return;
      }
    }
    toast("No unsubscribe option found on this message");
  };

  const decorateHeaderPills = (conv) => {
    const host = $(".hj", conv) || $(".gE", conv);
    if (!host) return;

    // Handle native unsubscribe replacement
    let unsubTarget = null;
    for (const sel of NATIVE_UNSUB_SELS) {
      const n = $(sel, conv);
      if (n) { unsubTarget = n; break; }
    }
    if (pref.unsubscribePill && pref.master && unsubTarget) {
      if (!unsubTarget.hasAttribute("data-zm-unsub-hidden")) {
        unsubTarget.setAttribute("data-zm-unsub-hidden", "1");
        unsubTarget.dataset.zmOrigDisplay = unsubTarget.style.display || "";
        unsubTarget.style.display = "none";
      }
    } else if (!pref.unsubscribePill || !pref.master) {
      $$("[data-zm-unsub-hidden]", conv).forEach((n) => {
        n.removeAttribute("data-zm-unsub-hidden");
        if (n.dataset.zmOrigDisplay) n.style.display = n.dataset.zmOrigDisplay;
        else n.style.removeProperty("display");
        delete n.dataset.zmOrigDisplay;
      });
    }

    const wantUnsub = !!(pref.unsubscribePill && pref.master && unsubTarget);
    const wantFilter = !!(pref.quickSenderSearch && pref.master && getActiveSenderEmail(conv));
    const wantMd = !!(pref.markdownExport && pref.master);

    let row = $(".zm-pill-row", host);
    const sig = [wantUnsub ? "U" : "", wantFilter ? "F" : "", wantMd ? "M" : ""].join("");
    if (row && row.dataset.zmSig === sig && (!wantUnsub || row.__zmUnsubTarget === unsubTarget)) return;
    if (row) row.remove();
    if (!sig) return;

    row = el("span", "zm-pill-row");
    row.dataset.zmSig = sig;
    row.__zmUnsubTarget = unsubTarget;

    if (wantUnsub) {
      const pill = el("button", "zm-unsub-pill", "\u2715 Unsubscribe");
      pill.type = "button";
      pill.title = "Unsubscribe (Alt+U)";
      pill.addEventListener("click", (e) => {
        e.stopPropagation();
        e.preventDefault();
        clickButton(unsubTarget);
        toast("Opening Gmail's unsubscribe\u2026");
      });
      row.appendChild(pill);
    }

    if (wantFilter) {
      const filterBtn = el("button", "zm-hdr-pill", "Filter sender");
      filterBtn.type = "button";
      filterBtn.title = "Find all emails from this sender (Alt+G)";
      filterBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        e.preventDefault();
        filterByCurrentSender();
      });
      row.appendChild(filterBtn);
    }

    if (wantMd) {
      const mdBtn = el("button", "zm-hdr-pill", "Copy MD");
      mdBtn.type = "button";
      mdBtn.title = "Copy thread as clean Markdown (Alt+M)";
      mdBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        e.preventDefault();
        copyThreadAsMarkdown();
      });
      row.appendChild(mdBtn);
    }

    host.appendChild(row);
  };


  /* =====================================================================
   * 8. MARKDOWN EXPORT
   * ===================================================================== */

  const nodeToMarkdown = (node) => {
    if (!node) return "";
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const tag = node.tagName.toLowerCase();
    if (node.classList && (node.classList.contains("gmail_quote") || node.classList.contains("zm-tracker-banner") || node.classList.contains("zm-quote-toggle"))) {
      return "";
    }
    if (tag === "script" || tag === "style" || tag === "img") return "";
    if (tag === "br") return "\n";
    const inner = Array.from(node.childNodes).map(nodeToMarkdown).join("");
    if (tag === "a" && node.getAttribute("href")) {
      const href = cleanUrl(node.href || node.getAttribute("href"));
      const txt = inner.trim() || href;
      return "[" + txt + "](" + href + ")";
    }
    if (tag === "b" || tag === "strong") return inner.trim() ? "**" + inner.trim() + "**" : "";
    if (tag === "i" || tag === "em") return inner.trim() ? "*" + inner.trim() + "*" : "";
    if (tag === "code") return "`" + inner + "`";
    if (tag === "pre") return "\n```\n" + inner.trim() + "\n```\n";
    if (tag === "li") return "- " + inner.trim() + "\n";
    if (/^h[1-6]$/.test(tag)) return "\n" + "#".repeat(parseInt(tag[1], 10)) + " " + inner.trim() + "\n\n";
    if (tag === "p" || tag === "div" || tag === "tr") return inner.trim() ? inner.trim() + "\n\n" : "";
    return inner;
  };

  const copyThreadAsMarkdown = () => {
    const conv = $("[role='main'] .iY");
    if (!conv) { toast("Open a conversation first"); return; }
    const subject = ($("h2.hP", conv) || $("[data-thread-perm-id]"))?.textContent?.trim() || "Gmail Thread";
    const messages = $$(".gs", conv);
    const participants = new Set();
    const parts = [];

    messages.forEach((msg, idx) => {
      const senderEl = $(".gD", msg);
      const senderName = senderEl?.textContent?.trim() || "Unknown";
      const senderEmail = senderEl?.getAttribute("email") || "";
      const dateStr = $(".g3", msg)?.getAttribute("title") || $(".g3", msg)?.textContent?.trim() || "";
      const toEls = $$(".g2", msg);
      const toStr = toEls.map((t) => t.getAttribute("email") || t.textContent.trim()).filter(Boolean).join(", ");
      const bodyEl = $(".a3s", msg) || $(".ii.gt", msg);
      if (senderEmail) participants.add(senderEmail);
      const bodyMd = bodyEl ? nodeToMarkdown(bodyEl).replace(/\n{3,}/g, "\n\n").trim() : "(collapsed)";
      parts.push(
        "### " + (idx + 1) + ". " + senderName + (senderEmail ? " <" + senderEmail + ">" : "") + "\n" +
        (dateStr ? "**Date:** " + dateStr + "\n" : "") +
        (toStr ? "**To:** " + toStr + "\n" : "") +
        "\n" + bodyMd
      );
    });

    const frontmatter = [
      "---",
      "subject: " + JSON.stringify(subject),
      "messages: " + messages.length,
      "participants: " + JSON.stringify(Array.from(participants)),
      "source: " + JSON.stringify(location.href),
      "---",
      "",
    ].join("\n");

    const md = frontmatter + "# " + subject + "\n\n" + parts.join("\n\n---\n\n");
    copyText(md).then((ok) =>
      toast(ok ? "Copied " + messages.length + " message" + (messages.length === 1 ? "" : "s") + " as Markdown" : "Copy failed"));
  };


  /* =====================================================================
   * 9. FAVICON BADGE, PWA APP BADGE & TAB TITLE SILENCER
   * ===================================================================== */

  const favicon = {
    canvas: null,
    origHref: null,
    lastTitle: null,
    lastRawCount: 0,
    init() {
      if (!this.canvas) {
        this.canvas = document.createElement("canvas");
        this.canvas.width = 64;
        this.canvas.height = 64;
      }
      this.lastTitle = null;
      this.update();
    },
    parseCount(title) {
      const m = title.match(/Inbox \(([\d,.\s]+)\)/i) || title.match(/^\(([\d,.\s]+)\)/);
      if (!m) return 0;
      const digits = m[1].replace(/[^\d]/g, "");
      return digits ? parseInt(digits, 10) : 0;
    },
    update() {
      const title = document.title || "";
      if (pref.hideTabUnreadCount && pref.master) {
        const cleaned = title.replace(/\s*\([\d,.\s]+\)\s*/g, " ").replace(/^\s+|\s+$/g, "");
        if (title !== cleaned) {
          this.lastRawCount = this.parseCount(title);
          document.title = cleaned;
        }
      } else if (title !== this.lastTitle) {
        this.lastRawCount = this.parseCount(title);
      }

      if (title === this.lastTitle) return;
      this.lastTitle = document.title || "";

      const count = this.lastRawCount;
      if (pref.pwaAppBadge && pref.master && typeof navigator.setAppBadge === "function") {
        try {
          if (count > 0) navigator.setAppBadge(count);
          else if (typeof navigator.clearAppBadge === "function") navigator.clearAppBadge();
        } catch { /* ignore */ }
      } else if (typeof navigator.clearAppBadge === "function" && (!pref.pwaAppBadge || !pref.master)) {
        try { navigator.clearAppBadge(); } catch { /* ignore */ }
      }

      if (!pref.faviconBadge || !pref.master) {
        this.restore();
        return;
      }
      this.draw(count);
    },
    restore() {
      const badge = $("link#zm-favicon");
      if (badge && this.origHref) badge.href = this.origHref;
      else if (badge) badge.remove();
    },
    draw(count) {
      try {
        const link = $("link[rel~='icon']") || $("link[rel='shortcut icon']");
        if (!link) return;
        if (!this.origHref) this.origHref = link.href;
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          const ctx = this.canvas.getContext("2d");
          ctx.clearRect(0, 0, 64, 64);
          ctx.drawImage(img, 0, 0, 64, 64);
          if (count > 0) {
            ctx.beginPath();
            ctx.arc(48, 48, 15, 0, 2 * Math.PI);
            ctx.fillStyle = "#d93025";
            ctx.fill();
            ctx.fillStyle = "#fff";
            ctx.font = "bold 19px Arial";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(count > 99 ? "99+" : String(count), 48, 49);
          }
          let badge = $("link#zm-favicon");
          if (!badge) {
            badge = link.cloneNode();
            badge.id = "zm-favicon";
            badge.removeAttribute("href");
            (document.head || document.documentElement).appendChild(badge);
          }
          badge.href = this.canvas.toDataURL("image/png");
        };
        img.onerror = () => this.restore();
        img.src = this.origHref;
      } catch {
        this.restore();
      }
    },
  };


  /* =====================================================================
   * 10. TOAST + SETTINGS PANEL
   * ===================================================================== */

  let toastTimer = null;
  const toast = (msg) => {
    try {
      let t = $("#zm-toast");
      if (!t) {
        t = el("div");
        t.id = "zm-toast";
        (document.body || document.documentElement).appendChild(t);
      }
      t.textContent = msg;
      t.classList.add("zm-show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => t.classList.remove("zm-show"), 2600);
    } catch { /* ignore */ }
  };

  // Atom glyph: circle-arrow + envelope flap (the classic Zenmail mark)
  const ATOM_GLYPH_SVG = () => {
    const svg = svgEl("svg", { viewBox: "0 0 48 48" });
    svg.appendChild(svgEl("path", {
      d: "M38.61 20.63A15 15 0 1 1 27.38 9.39",
      fill: "none", stroke: "currentColor", "stroke-width": "3.8", "stroke-linecap": "round",
    }));
    svg.appendChild(svgEl("path", {
      d: "M16.5 20.5 24 28.5 31.5 20.5",
      fill: "none", stroke: "currentColor", "stroke-width": "3.2",
      "stroke-linecap": "round", "stroke-linejoin": "round",
    }));
    return svg;
  };

  // Agetha mascot: sleepy cream-haired face with a paperclip hairclip (Zenmail's mascot)
  let _mascotId = 0;
  const MASCOT_SVG = (cls) => {
    const uid = ++_mascotId;
    const svg = svgEl("svg", {
      class: cls ? cls + " zm-mascot" : "zm-mascot",
      viewBox: "0 0 64 64", role: "img", "aria-label": "Zenmail Agetha mascot logo",
    });
    const defs = svgEl("defs");
    const grad = svgEl("linearGradient", { id: "zen-mascot-bg-" + uid, x1: "0", y1: "0", x2: "1", y2: "1" });
    grad.appendChild(svgEl("stop", { offset: "0", "stop-color": "#1f242d" }));
    grad.appendChild(svgEl("stop", { offset: "1", "stop-color": "#2c3340" }));
    defs.appendChild(grad);
    const clip = svgEl("clipPath", { id: "zen-mascot-clip-" + uid });
    clip.appendChild(svgEl("rect", { x: "1", y: "1", width: "62", height: "62", rx: "14.5" }));
    defs.appendChild(clip);
    svg.appendChild(defs);
    svg.appendChild(svgEl("rect", { x: "1", y: "1", width: "62", height: "62", rx: "14.5", fill: "url(#zen-mascot-bg-" + uid + ")" }));
    const g = svgEl("g", { "clip-path": "url(#zen-mascot-clip-" + uid + ")" });
    // back hair
    g.appendChild(svgEl("path", { d: "M0 16 L64 16 L64 64 L0 64 Z", fill: "#c4bba8" }));
    // face
    g.appendChild(svgEl("path", { d: "M8 64 L7 43 Q6 23 12 14 L52 14 Q58 23 57 43 L56 64 Z", fill: "#e8ded7" }));
    // side locks
    g.appendChild(svgEl("path", { d: "M0 21 L8.5 20 L7 58 L2 62 L0 60 Z", fill: "#dfd2bc" }));
    g.appendChild(svgEl("path", { d: "M55.5 20 L64 21 L64 60 L62 62 L57 58 Z", fill: "#dfd2bc" }));
    // top-left cream block
    g.appendChild(svgEl("path", { d: "M0 0 L21 0 L18 25 L7 26 L0 24 Z", fill: "#e4d8c3" }));
    g.appendChild(svgEl("path", { d: "M0 14 L11 19", fill: "none", stroke: "#6b6257", "stroke-width": "0.9", "stroke-linecap": "round" }));
    // bedhead bangs
    g.appendChild(svgEl("path", { d: "M18 0 L64 0 L64 25 L55 26 L43 25 L36 30 L31 23 L24 26 L16 25 Z", fill: "#f7f6f2" }));
    g.appendChild(svgEl("path", { d: "M34 0 L32 22 M48 6 L56 17", fill: "none", stroke: "#6b6257", "stroke-width": "0.9", "stroke-linecap": "round" }));
    // top-right accent
    g.appendChild(svgEl("path", { d: "M54 0 L64 0 L64 13 L56 12 Z", fill: "#dfd0b4" }));
    // paperclip hairclip (subtle Clippy eyes)
    const clipG = svgEl("g", { transform: "translate(13.5, 13.5) rotate(-14)" });
    clipG.appendChild(svgEl("path", {
      d: "M3 4.2 L11.2 4.2 C13.4 4.2, 13.4 7.6, 11.2 7.6 L2.2 7.6 C-0.4 7.6, -0.4 1.2, 2.2 1.2 L12.2 1.2",
      fill: "none", stroke: "#232836", "stroke-width": "2.4", "stroke-linecap": "round", "stroke-linejoin": "round",
    }));
    clipG.appendChild(svgEl("path", {
      d: "M3 4.2 L11.2 4.2 C13.4 4.2, 13.4 7.6, 11.2 7.6 L2.2 7.6 C-0.4 7.6, -0.4 1.2, 2.2 1.2 L12.2 1.2",
      fill: "none", stroke: "#dce3ef", "stroke-width": "1.2", "stroke-linecap": "round", "stroke-linejoin": "round",
    }));
    clipG.appendChild(svgEl("path", { d: "M3.2 -1 Q4.5 -1.8 5.7 -1 M6.5 -1 Q7.8 -1.8 9 -1", fill: "none", stroke: "#232836", "stroke-width": "0.65", "stroke-linecap": "round" }));
    clipG.appendChild(svgEl("circle", { cx: "4.5", cy: "1.1", r: "1.45", fill: "#ffffff", stroke: "#232836", "stroke-width": "0.65" }));
    clipG.appendChild(svgEl("circle", { cx: "4.8", cy: "1.2", r: "0.65", fill: "#232836" }));
    clipG.appendChild(svgEl("circle", { cx: "7.7", cy: "1.1", r: "1.45", fill: "#ffffff", stroke: "#232836", "stroke-width": "0.65" }));
    clipG.appendChild(svgEl("circle", { cx: "8.0", cy: "1.2", r: "0.65", fill: "#232836" }));
    g.appendChild(clipG);
    // droopy eyes
    const eyeL = svgEl("g", { transform: "translate(17.5, 35.5) rotate(-8)" });
    eyeL.appendChild(svgEl("path", { d: "M-6.3 0 L6.3 0 C6.3 4.6, -6.3 4.6, -6.3 0 Z", fill: "#7289a8", stroke: "#232836", "stroke-width": "1.45", "stroke-linejoin": "round" }));
    g.appendChild(eyeL);
    const eyeR = svgEl("g", { transform: "translate(46.5, 35.5) rotate(8)" });
    eyeR.appendChild(svgEl("path", { d: "M-6.3 0 L6.3 0 C6.3 4.6, -6.3 4.6, -6.3 0 Z", fill: "#7289a8", stroke: "#232836", "stroke-width": "1.45", "stroke-linejoin": "round" }));
    g.appendChild(eyeR);
    // deadpan mouth
    g.appendChild(svgEl("path", { d: "M26 51.8 L38 51", fill: "none", stroke: "#232836", "stroke-width": "1.6", "stroke-linecap": "round" }));
    svg.appendChild(g);
    svg.appendChild(svgEl("rect", { x: "1", y: "1", width: "62", height: "62", rx: "14.5", fill: "none", stroke: "#8b9bb4", "stroke-width": "1.2", opacity: "0.7" }));
    return svg;
  };

  const LOGO_SVG = () => {
    if (pref.mascot) return MASCOT_SVG("zm-logo");
    const svg = svgEl("svg", { class: "zm-logo", viewBox: "0 0 48 48" });
    svg.appendChild(svgEl("rect", { x: "1.5", y: "1.5", width: "45", height: "45", rx: "11", fill: "#f5efe2" }));
    svg.appendChild(svgEl("path", {
      d: "M38.61 20.63A15 15 0 1 1 27.38 9.39",
      fill: "none", stroke: "#26211b", "stroke-width": "3.8", "stroke-linecap": "round",
    }));
    svg.appendChild(svgEl("path", {
      d: "M16.5 20.5 24 28.5 31.5 20.5",
      fill: "none", stroke: "#26211b", "stroke-width": "3.2",
      "stroke-linecap": "round", "stroke-linejoin": "round",
    }));
    svg.appendChild(svgEl("circle", { cx: "34.6", cy: "13.4", r: "2.5", fill: "#d0453a" }));
    return svg;
  };

  const panel = {
    el: null,
    backdrop: null,
    open: false,

    build() {
      if (this.el && this.el.isConnected) return;
      const mount = document.body || document.documentElement;
      if (!mount) return;
      const backdrop = el("div", "zm-panel-backdrop");
      const p = el("div", "zm-panel");
      p.setAttribute("role", "dialog");

      const header = el("header");
      header.appendChild(LOGO_SVG());
      header.appendChild(el("h1", null, "Zenmail"));
      const close = el("button", "zm-close", "\u2715");
      close.setAttribute("aria-label", "Close");
      header.appendChild(close);

      const body = el("div", "zm-body");

      const footer = el("footer");
      footer.appendChild(el("span", null, "v" + ZM_VERSION + " \u00B7 MIT"));
      const actions = el("span", "zm-actions");
      const exportBtn = el("button", "zm-btn", "Export");
      const importBtn = el("button", "zm-btn", "Import");
      actions.appendChild(exportBtn);
      actions.appendChild(importBtn);
      footer.appendChild(actions);

      p.appendChild(header);
      p.appendChild(body);
      p.appendChild(footer);
      mount.appendChild(backdrop);
      mount.appendChild(p);

      this.el = p;
      this.backdrop = backdrop;
      close.addEventListener("click", () => this.closePanel());
      backdrop.addEventListener("click", () => this.closePanel());
      exportBtn.addEventListener("click", () => safely("export", exportSettings));
      importBtn.addEventListener("click", () => safely("import", importSettings));
    },

    render() {
      if (!this.el) return;
      const body = $(".zm-body", this.el);
      if (!body) return;

      const switchRow = (key, label, desc) => {
        const row = el("div", "zm-row");
        const lab = el("div", "zm-label", label);
        if (desc) lab.appendChild(el("div", "zm-desc", desc));
        const sw = el("button", "zm-switch");
        sw.type = "button";
        sw.setAttribute("role", "switch");
        sw.setAttribute("aria-checked", pref[key] ? "true" : "false");
        sw.dataset.key = key;
        row.appendChild(lab);
        row.appendChild(sw);
        return row;
      };

      const selectRow = (key, label, options) => {
        const row = el("div", "zm-row");
        row.appendChild(el("div", "zm-label", label));
        const sel = el("select", "zm-select");
        sel.dataset.key = key;
        options.forEach((o) => {
          const val = Array.isArray(o) ? o[0] : o;
          const name = Array.isArray(o) ? o[1] : o;
          const opt = el("option", null, name);
          opt.value = val;
          if (String(pref[key]) === String(val)) opt.selected = true;
          sel.appendChild(opt);
        });
        row.appendChild(sel);
        return row;
      };

      const numberRow = (key, label, desc, min, max) => {
        const row = el("div", "zm-row");
        const lab = el("div", "zm-label", label);
        if (desc) lab.appendChild(el("div", "zm-desc", desc));
        const input = el("input", "zm-input");
        input.type = "number";
        input.dataset.key = key;
        input.value = pref[key];
        input.setAttribute("min", min);
        input.setAttribute("max", max);
        row.appendChild(lab);
        row.appendChild(input);
        return row;
      };

      const actionRow = (id, label, desc) => {
        const row = el("div", "zm-row");
        const lab = el("div", "zm-label", label);
        if (desc) lab.appendChild(el("div", "zm-desc", desc));
        const btn = el("button", "zm-btn", "Open");
        btn.dataset.action = id;
        row.appendChild(lab);
        row.appendChild(btn);
        return row;
      };

      const section = (title, rows) => {
        const s = el("section");
        s.appendChild(el("h2", null, title));
        rows.forEach((r) => s.appendChild(r));
        return s;
      };

      clearEl(body);
      body.appendChild(section("Basic HTML mode", [
        switchRow("legacyMode", "Basic HTML mode", "Dense list, text nav, classic toolbar, no animations"),
        switchRow("compactRows", "Compact rows", "Tighter list rows"),
        switchRow("toolbarLabels", "Toolbar text labels", "Text-only Archive / Spam / Delete\u2026 buttons"),
        switchRow("actionBar", "Always-visible toolbar", "Text buttons above the toolbar, list view only"),
        switchRow("hideBigReplyBtns", "Hide bottom Reply pills", "Remove oversized Reply / Forward buttons"),
        switchRow("flashPreview", "Flash preview (experimental)", "Cached inbox + read-only Atom unread feed while Gmail loads"),
        switchRow("atomEqual", "Atom-Equal mode", "Replace Gmail's inbox list with the exact Flash/Atom UI (experimental)"),
      ]));
      body.appendChild(section("Interface", [
        switchRow("master", "Enable Zenmail", "Master switch for everything"),
        switchRow("hideAppBar", "Hide top-bar extras", "Apps grid, support and Upgrade chip"),
        switchRow("hideChatMeet", "Hide Chat & Meet", "Removes them from the left nav"),
        switchRow("hideGemini", "Hide Gemini", "Button, AI summaries and side panes"),
        switchRow("hideSidePanel", "Hide side panel", "Calendar / Keep / Tasks rail on the right"),
        switchRow("hideFooter", "Hide footer", "Storage & usage bar at the bottom"),
        switchRow("hideTabs", "Hide category tabs", "Primary / Social / Promotions"),
        switchRow("hideAds", "Hide ads", "Sponsored rows and ad chips"),
        switchRow("hidePromos", "Hide Promotions rows", "Rows labeled Promotions"),
        switchRow("hideImportance", "Hide importance markers", "Yellow markers column"),
        switchRow("hideStars", "Hide star column", "Star toggle in the list"),
        switchRow("hideInboxButton", "Hide/Show Inbox toggle", "Inbox When Ready style calm focus button"),
        switchRow("darkLoadingScreen", "Dark loading screen", "Prevents white flash on load in dark mode"),
      ]));
      body.appendChild(section("List", [
        switchRow("showSenderEmail", "Show sender email", "Inline address next to sender (Alt+click searches)"),
        switchRow("otpQuickCopy", "2FA / OTP quick-copy", "One-click copy chip for codes in snippets"),
        switchRow("fullDate", "Full dates", "Complete timestamps on rows"),
        switchRow("hideListCount", "Hide nav unread counts", "Per-label counts in the left nav"),
      ]));
      body.appendChild(section("Privacy & security", [
        switchRow("blockTrackers", "Block tracking pixels", "Stops email trackers (excludes spacer.gif)"),
        switchRow("showTrackerCount", "Show tracker count", "Banner on each message"),
        switchRow("cleanLinks", "Clean tracking links", "Removes utm_* / fbclid and friends"),
        switchRow("unwrapRedirects", "Unwrap redirect links", "Bypasses google.com/url?q= & click trackers"),
        switchRow("autoCleanOnCopy", "Clean links on copy", "Cleans & unwraps URLs in copied text"),
        switchRow("linkMismatchWarn", "Phishing link warnings", "Hover alert for spoofed, punycode & short URLs"),
        switchRow("unsubscribePill", "Unsubscribe pill", "Replaces native link with a clean pill (Alt+U)"),
      ]));
      body.appendChild(section("Reading & compose", [
        numberRow("messageWidth", "Reading width (px)", "Max width of email bodies", 500, 1400),
        numberRow("listWidth", "List width (px)", "Max width of the email list", 600, 1800),
        selectRow("fontFace", "Font", [["System", "System"], ["Serif", "Serif"], ["Mono", "Mono"]]),
        numberRow("fontSize", "Font size (px)", "Email body font size", 11, 22),
        switchRow("monoPlainText", "Monospace plain text", "Monospace for plain-text emails & compose"),
        switchRow("darkEmailBody", "Dark email bodies", "Dark surface for email bodies & compose"),
        switchRow("attachmentsOnTop", "Attachments on top", "Move attachment strip above message body"),
        switchRow("collapseQuotes", "Collapse quoted text", "Fold replies behind a Show/Hide toggle"),
        switchRow("reverseConversation", "Newest message first", "Reverse thread order when reading"),
        switchRow("scrollToTopOnOpen", "Scroll to top on open", "Conversations open at the top"),
        switchRow("cleanPrint", "Clean print layout", "Hide logos, chrome & banners when printing"),
      ]));
      body.appendChild(section("Workflow & behavior", [
        switchRow("faviconBadge", "Unread badge on favicon", "Count drawn on the tab icon"),
        switchRow("pwaAppBadge", "OS / PWA app badge", "Sync unread count via Badging API"),
        switchRow("hideTabUnreadCount", "Hide tab title count", "Strip (N) unread count from browser tab"),
        switchRow("quickSenderSearch", "Filter sender pill", "Header pill + Alt+G to search from sender"),
        switchRow("markdownExport", "Copy as Markdown", "Header pill + Alt+M to copy thread as MD"),
        switchRow("commandPalette", "Command palette", "Press Ctrl+K / \u2318K for quick actions"),
        switchRow("keyboardHelp", "\u201C?\u201D shortcut overlay", "Press ? for the shortcut list"),
        switchRow("showWhatsNew", "Show what's new", "One-time toast per version"),
        actionRow("palette", "Command palette", "Open quick launcher (Ctrl+K)"),
        actionRow("shortcuts", "Keyboard shortcuts", "Alt+S, Alt+H, Alt+G, Alt+M, Alt+U\u2026"),
      ]));

      $$(".zm-switch", body).forEach((sw) => {
        sw.addEventListener("click", () => {
          const key = sw.dataset.key;
          setPref(key, !pref[key]);
          sw.setAttribute("aria-checked", pref[key] ? "true" : "false");
        });
      });
      $$(".zm-select", body).forEach((sel) => {
        sel.addEventListener("change", () => setPref(sel.dataset.key, sel.value));
      });
      $$(".zm-input", body).forEach((input) => {
        input.addEventListener("change", () => {
          let v = parseInt(input.value, 10);
          if (isNaN(v)) v = DEFAULTS[input.dataset.key];
          const min = parseInt(input.min, 10);
          const max = parseInt(input.max, 10);
          if (!isNaN(min) && v < min) v = min;
          if (!isNaN(max) && v > max) v = max;
          input.value = v;
          setPref(input.dataset.key, v);
        });
      });
      $$("[data-action]", body).forEach((btn) => {
        btn.addEventListener("click", () => {
          if (btn.dataset.action === "shortcuts") safely("shortcuts", showShortcuts);
          if (btn.dataset.action === "palette") { this.closePanel(); safely("palette", openCommandPalette); }
        });
      });
    },

    openPanel() {
      try {
        this.build();
        this.render();
        if (!this.el) { toast("Zenmail: panel could not be built"); return; }
        this.el.classList.add("zm-open");
        this.backdrop.classList.add("zm-open");
        this.open = true;
      } catch (e) {
        warn("panel openPanel failed", e);
        toast("Zenmail: settings panel error \u2014 " + (e && e.message ? e.message : e));
      }
    },
    closePanel() {
      if (!this.el) return;
      this.el.classList.remove("zm-open");
      this.backdrop.classList.remove("zm-open");
      this.open = false;
    },
    toggle() {
      if (this.open) this.closePanel();
      else this.openPanel();
    },
  };

  const setPref = (key, value, opts) => {
    if (key === "atomEqual") {
      if (value && pref.master) {
        flashPreview.dismissed = false;
        safely("atomEqualShow", () => {
          flashPreview.show({ live: true });
          const main = $("[role='main']");
          if (main && !$(".iY", main)) flashPreview.capture(main, true);
        });
      } else {
        safely("atomEqualHide", () => flashPreview.hide(false, true));
      }
    }
    if (key === "flashPreview" && value && !(opts && opts.confirmed)) {
      // Keep the switch off visually until the user confirms inside the Atom info popup
      const sw = $(".zm-panel .zm-switch[data-key='flashPreview']");
      if (sw) sw.setAttribute("aria-checked", "false");
      showAtomInfoModal({
        confirm: true,
        onConfirm: () => {
          const btn = $(".zm-panel .zm-switch[data-key='flashPreview']");
          if (btn) btn.setAttribute("aria-checked", "true");
          setPref("flashPreview", true, { confirmed: true });
          toast("Flash preview enabled for next load");
        },
      });
      return;
    }
    pref[key] = value;
    applyPrefsToClasses();
    if (key === "faviconBadge" || key === "pwaAppBadge" || key === "hideTabUnreadCount") favicon.init();
    if (key === "hideAds" && !value) safely("untagAds", untagAds);
    if (key === "showSenderEmail" && !value) $$(".zm-sender-email").forEach((n) => n.remove());
    if (key === "otpQuickCopy" && !value) {
      $$(".zm-otp-chip").forEach((n) => n.remove());
      $$("[data-zm-otp-checked]").forEach((n) => n.removeAttribute("data-zm-otp-checked"));
    }
    if (["showTrackerCount", "blockTrackers", "toolbarLabels", "legacyMode",
         "compactRows", "actionBar", "fullDate", "hidePromos",
         "unsubscribePill", "showSenderEmail", "otpQuickCopy", "hideInboxButton",
         "attachmentsOnTop", "collapseQuotes", "quickSenderSearch", "markdownExport"].includes(key)) {
      scheduleSweep();
    }
    log("pref:", key, "=", value);
  };

  const exportSettings = () => {
    const json = JSON.stringify({ name: "zenmail", version: ZM_VERSION, prefs: userPrefs }, null, 2);
    copyText(json).then((ok) => {
      if (ok) toast("Settings copied to clipboard");
      else {
        try {
          const blob = new Blob([json], { type: "application/json" });
          const a = el("a");
          a.href = URL.createObjectURL(blob);
          a.download = "zenmail-settings.json";
          a.click();
          toast("Settings downloaded");
        } catch {
          toast("Export failed");
        }
      }
    });
  };

  const importSettings = () => {
    const paste = prompt("Paste exported Zenmail settings JSON:");
    if (!paste) return;
    try {
      const data = JSON.parse(paste);
      if (!data || data.name !== "zenmail") throw new Error("not a Zenmail export");
      userPrefs = sanitizePrefs(data.prefs || {});
      storage.set(PREFS_KEY, userPrefs);
      applyPrefsToClasses();
      panel.render();
      scheduleSweep();
      toast("Settings imported \u2713");
    } catch (err) {
      toast("Import failed: " + err.message);
    }
  };


  /* =====================================================================
   * 11. COMMAND PALETTE, SHORTCUTS OVERLAY, ZEN MODE & WHAT'S NEW
   * ===================================================================== */

  const getCommands = () => [
    { label: "Open Zenmail settings", kbd: "Ctrl+S", run: () => panel.openPanel() },
    { label: "Toggle Zenmail master switch", kbd: "Alt+S", run: () => { setPref("master", !pref.master); toast("Zenmail " + (pref.master ? "on" : "off")); } },
    { label: "Toggle Zen mode (hide inbox)", kbd: "Alt+H", run: () => toggleZen() },
    { label: "Toggle Hide/Show Inbox", kbd: "", run: () => { if (!pref.hideInboxButton) setPref("hideInboxButton", true); toggleInboxHidden(); } },
    { label: "Filter messages from current sender", kbd: "Alt+G", run: () => filterByCurrentSender() },
    { label: "Copy thread as Markdown", kbd: "Alt+M", run: () => copyThreadAsMarkdown() },
    { label: "Copy conversation link", kbd: "Alt+L", run: () => copyConversationLink() },
    { label: "Unsubscribe from mailing list", kbd: "Alt+U", run: () => triggerUnsubscribe() },
    { label: "Toggle quoted text collapse", kbd: "", run: () => { setPref("collapseQuotes", !pref.collapseQuotes); toast("Collapse quotes " + (pref.collapseQuotes ? "on" : "off")); } },
    { label: "Toggle attachments on top", kbd: "", run: () => { setPref("attachmentsOnTop", !pref.attachmentsOnTop); toast("Attachments on top " + (pref.attachmentsOnTop ? "on" : "off")); } },
    { label: "Toggle dark email bodies", kbd: "", run: () => { setPref("darkEmailBody", !pref.darkEmailBody); toast("Dark email bodies " + (pref.darkEmailBody ? "on" : "off")); } },
    { label: "Toggle reverse conversation order", kbd: "", run: () => { setPref("reverseConversation", !pref.reverseConversation); toast("Newest first " + (pref.reverseConversation ? "on" : "off")); } },
    { label: "Toggle show full sender emails", kbd: "", run: () => { setPref("showSenderEmail", !pref.showSenderEmail); toast("Sender emails " + (pref.showSenderEmail ? "on" : "off")); } },
    { label: "Toggle tab title unread count", kbd: "", run: () => { setPref("hideTabUnreadCount", !pref.hideTabUnreadCount); toast("Tab unread count " + (pref.hideTabUnreadCount ? "hidden" : "shown")); } },
    { label: "Print current view", kbd: "", run: () => window.print() },
    { label: "Go to Inbox", kbd: "", run: () => { location.hash = "#inbox"; } },
    { label: "Go to Unread emails", kbd: "", run: () => { location.hash = "#search/is%3Aunread"; } },
    { label: "Go to Starred", kbd: "", run: () => { location.hash = "#starred"; } },
    { label: "Go to Sent", kbd: "", run: () => { location.hash = "#sent"; } },
    { label: "Go to Drafts", kbd: "", run: () => { location.hash = "#drafts"; } },
    { label: "Go to All Mail", kbd: "", run: () => { location.hash = "#all"; } },
    { label: "Show keyboard shortcuts", kbd: "?", run: () => showShortcuts() },
  ];

  const openCommandPalette = () => {
    if ($(".zm-cmd-overlay")) return;
    const overlay = el("div", "zm-cmd-overlay");
    const card = el("div", "zm-cmd-card");
    const input = el("input", "zm-cmd-input");
    input.type = "text";
    input.placeholder = "Type a Zenmail command\u2026";
    const list = el("div", "zm-cmd-list");
    card.appendChild(input);
    card.appendChild(list);
    overlay.appendChild(card);
    document.body.appendChild(overlay);

    const all = getCommands();
    let filtered = all;
    let activeIdx = 0;

    const close = () => overlay.remove();

    const renderList = () => {
      clearEl(list);
      filtered.forEach((cmd, i) => {
        const item = el("div", "zm-cmd-item" + (i === activeIdx ? " zm-active" : ""));
        item.appendChild(el("span", null, cmd.label));
        if (cmd.kbd) item.appendChild(el("span", "zm-cmd-kbd", cmd.kbd));
        item.addEventListener("click", () => { close(); safely("cmd", cmd.run); });
        list.appendChild(item);
      });
    };

    input.addEventListener("input", () => {
      const q = input.value.trim().toLowerCase();
      filtered = q ? all.filter((c) => c.label.toLowerCase().includes(q)) : all;
      activeIdx = 0;
      renderList();
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); close(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); if (filtered.length) { activeIdx = (activeIdx + 1) % filtered.length; renderList(); } }
      else if (e.key === "ArrowUp") { e.preventDefault(); if (filtered.length) { activeIdx = (activeIdx - 1 + filtered.length) % filtered.length; renderList(); } }
      else if (e.key === "Enter" && filtered[activeIdx]) { e.preventDefault(); const cmd = filtered[activeIdx]; close(); safely("cmd", cmd.run); }
    });

    overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
    renderList();
    input.focus();
  };

  const SHORTCUT_ROWS = [
    ["Ctrl+K / \u2318K", "Open command palette"],
    ["Ctrl+S / \u2318S", "Open Zenmail settings"],
    ["?", "Show this overlay"],
    ["Alt+S", "Toggle Zenmail on/off"],
    ["Alt+H", "Zen mode \u2014 hide inbox list"],
    ["Alt+G", "Filter messages from sender"],
    ["Alt+M", "Copy thread as Markdown"],
    ["Alt+U", "Unsubscribe from mailing list"],
    ["Alt+L", "Copy link to conversation"],
    ["Alt+B", "Toggle favicon unread badge"],
    ["Esc", "Close palettes and panels"],
  ];

  const showShortcuts = () => {
    if ($(".zm-shortcut-overlay")) return;
    const overlay = el("div", "zm-shortcut-overlay");
    const card = el("div", "zm-shortcut-card");
    card.appendChild(el("h2", null, "Zenmail shortcuts"));
    const table = el("table");
    SHORTCUT_ROWS.forEach(([keys, desc]) => {
      const tr = el("tr");
      const td1 = el("td");
      keys.split(" ").forEach((piece, i) => {
        if (i > 0) td1.appendChild(document.createTextNode(" "));
        if (piece === "+" || piece === "/") td1.appendChild(document.createTextNode(piece));
        else td1.appendChild(el("kbd", null, piece));
      });
      tr.appendChild(td1);
      tr.appendChild(el("td", null, desc));
      table.appendChild(tr);
    });
    card.appendChild(table);
    const foot = el("div");
    foot.style.cssText = "margin-top:18px;text-align:right";
    const closeBtn = el("button", "zm-btn", "Close");
    closeBtn.id = "zm-sc-close";
    foot.appendChild(closeBtn);
    card.appendChild(foot);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay || e.target === closeBtn) overlay.remove();
    });
  };

  const zenState = { active: false };

  const toggleZen = () => {
    const html = document.documentElement;
    if (!html.classList.contains("zm-zen") && !$("[role='main'] .iY")) {
      toast("Open a conversation first, then enter zen mode");
      return;
    }
    const on = html.classList.toggle("zm-zen");
    if (on) {
      const banner = el("div");
      banner.id = "zm-zen-banner";
      banner.appendChild(document.createTextNode("Zen mode \u2014 inbox hidden \u00B7 "));
      const exit = el("a", null, "exit");
      exit.id = "zm-zen-exit";
      exit.addEventListener("click", toggleZen);
      banner.appendChild(exit);
      document.body.appendChild(banner);
    } else {
      const b = $("#zm-zen-banner");
      if (b) b.remove();
    }
    zenState.active = on;
  };

  const copyConversationLink = () => {
    copyText(location.href).then((ok) =>
      toast(ok ? "Conversation link copied" : "Copy failed"));
  };

  const whatsNew = {
    notes: [
      "v2.6.2: Mascot Mode \u2014 flip it in the userscript-manager menu and Agetha (paperclip hairclip and all) takes over the header button, the Atom gear and the settings panel logo",
      "Atom-Equal v2.6.1: fixed stale 'Read-only preview' badge in live mode, and injected Zenmail features (OTP quick-copy chips, sender emails, full-date tooltips, clean links, tracker blocking & Copy Markdown) right into Atom-Equal",
    ],
    check() {
      if (!pref.showWhatsNew || state.seenVersion === ZM_VERSION) return;
      const t = el("div", "zm-whatsnew-toast");
      t.appendChild(el("h3", null, "Zenmail " + ZM_VERSION + " installed \uD83C\uDF89"));
      const list = el("ul", "zm-whatsnew-list");
      this.notes.forEach((n) => list.appendChild(el("li", null, n)));
      t.appendChild(list);
      const btn = el("button", null, "Got it");
      btn.addEventListener("click", () => {
        state.seenVersion = ZM_VERSION;
        saveState();
        t.remove();
      });
      t.appendChild(btn);
      document.body.appendChild(t);
    },
  };


  /* =====================================================================
   * 12. KEYBOARD
   * ===================================================================== */

  const keyboard = {
    init() {
      window.addEventListener("keydown", (e) => {
        const composing =
          e.target.isContentEditable ||
          e.target.tagName === "INPUT" ||
          e.target.tagName === "TEXTAREA";
        const shiftOnly = e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey;

        if (e.key === "Escape") {
          const cmd = $(".zm-cmd-overlay");
          if (cmd) { cmd.remove(); return; }
          const overlay = $(".zm-shortcut-overlay");
          if (overlay) { overlay.remove(); return; }
          if (panel.open) { panel.closePanel(); return; }
          return;
        }
        if (pref.keyboardHelp && e.key === "?" && shiftOnly && !composing) {
          e.preventDefault();
          safely("shortcuts", showShortcuts);
          return;
        }
        if (e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey &&
            e.key.toLowerCase() === "s" && !composing) {
          e.preventDefault();
          setPref("master", !pref.master);
          toast("Zenmail " + (pref.master ? "on" : "off"));
          return;
        }
        if (!pref.master || composing) return;

        if (e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
          const k = e.key.toLowerCase();
          if (k === "h") { e.preventDefault(); safely("zen", toggleZen); }
          else if (k === "l") { e.preventDefault(); copyConversationLink(); }
          else if (k === "g" && pref.quickSenderSearch) { e.preventDefault(); safely("filterSender", filterByCurrentSender); }
          else if (k === "m" && pref.markdownExport) { e.preventDefault(); safely("copyMd", copyThreadAsMarkdown); }
          else if (k === "u") { e.preventDefault(); safely("unsub", triggerUnsubscribe); }
          else if (k === "b") {
            e.preventDefault();
            setPref("faviconBadge", !pref.faviconBadge);
            toast("Favicon badge " + (pref.faviconBadge ? "on" : "off"));
          }
          return;
        }
        const cmdKey = e.metaKey || e.ctrlKey;
        if (cmdKey && e.key.toLowerCase() === "s" && !e.altKey) {
          e.preventDefault();
          panel.toggle();
        } else if (cmdKey && e.key.toLowerCase() === "k" && !e.altKey && pref.commandPalette) {
          e.preventDefault();
          safely("palette", openCommandPalette);
        }
      }, true);
    },
  };


  /* ---------- Experimental Flash Preview + Atom Info Popup ---------- */

  const getAccountIndex = () => {
    const m = location.pathname.match(/\/mail\/u\/(\d+)/);
    return m ? m[1] : "0";
  };

  const getFlashCacheKey = () => "zenmail:flashCache:" + getAccountIndex();

  const showAtomInfoModal = ({ confirm = false, onConfirm } = {}) => {
    const existing = $(".zm-atom-backdrop");
    if (existing) existing.remove();
    const acct = getAccountIndex();
    const backdrop = el("div", "zm-atom-backdrop");
    const card = el("div", "zm-atom-card");
    card.appendChild(el("h2", null, "How Flash preview works (Gmail Atom feed)"));
    card.appendChild(el("p", null,
      "Flash preview shows an instant inbox shell while Gmail's full web app loads behind it, using three local sources:"
    ));
    const list = el("ul");
    const li0 = el("li");
    li0.appendChild(document.createTextNode("Embedded boot data: "));
    li0.appendChild(document.createTextNode("Zenmail passively reads Gmail's own initial inbox payload ("));
    li0.appendChild(el("code", null, "_GM_setData.a6jdv"));
    li0.appendChild(document.createTextNode(") as the page loads, giving a fresh first frame with zero extra network requests."));
    list.appendChild(li0);

    const li1 = el("li");
    li1.appendChild(document.createTextNode("Cached snapshot: "));
    li1.appendChild(document.createTextNode("If boot data isn't present yet, Zenmail falls back to up to 35 locally cached rows from your last visit."));
    list.appendChild(li1);

    const li2 = el("li");
    li2.appendChild(document.createTextNode("Live Atom feed: "));
    li2.appendChild(el("code", null, "/mail/u/" + acct + "/feed/atom"));
    li2.appendChild(document.createTextNode(" — fetched same-origin using your existing Gmail login cookies. No Google Cloud project, API key, or OAuth setup is needed, and nothing leaves your browser."));
    list.appendChild(li2);

    const li3 = el("li");
    li3.appendChild(document.createTextNode("Read-only limit: "));
    li3.appendChild(document.createTextNode("Google's Atom feed only returns your ~20 most recent unread messages (sender, subject, snippet, time, and link). It cannot archive, delete, mark read, or send mail."));
    list.appendChild(li3);

    const li4 = el("li");
    li4.appendChild(document.createTextNode("Auto hand-off: "));
    li4.appendChild(document.createTextNode("The preview fades out automatically as soon as Gmail's real inbox or conversation finishes rendering (or after 15 seconds max)."));
    list.appendChild(li4);
    card.appendChild(list);

    const actions = el("div", "zm-atom-actions");
    const close = () => backdrop.remove();
    if (confirm) {
      const cancelBtn = el("button", "zm-atom-btn", "Cancel");
      cancelBtn.type = "button";
      cancelBtn.addEventListener("click", close);
      const okBtn = el("button", "zm-atom-btn primary", "Enable Flash preview");
      okBtn.type = "button";
      okBtn.addEventListener("click", () => {
        close();
        if (typeof onConfirm === "function") onConfirm();
      });
      actions.appendChild(cancelBtn);
      actions.appendChild(okBtn);
    } else {
      const okBtn = el("button", "zm-atom-btn primary", "Got it");
      okBtn.type = "button";
      okBtn.addEventListener("click", close);
      actions.appendChild(okBtn);
    }
    card.appendChild(actions);
    backdrop.appendChild(card);
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
    (document.body || document.documentElement).appendChild(backdrop);
  };

  const formatShortEpoch = (ms) => {
    const n = Number(ms);
    if (!Number.isFinite(n) || n <= 0) return "";
    const d = new Date(n);
    if (Number.isNaN(d.getTime())) return "";
    const now = new Date();
    const sameDay = d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    if (sameDay) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  };

  const threadIdToHref = (rawId) => {
    if (typeof rawId !== "string") return "";
    const m = rawId.match(/^thread-f:(\d+)$/);
    if (!m) return "";
    try {
      return "#inbox/" + BigInt(m[1]).toString(16);
    } catch {
      return "";
    }
  };

  const parseBootA6jdv = (a6jdv) => {
    if (!Array.isArray(a6jdv)) return [];
    const out = [];
    a6jdv.forEach((entry, sIdx) => {
      if (!Array.isArray(entry) || typeof entry[2] !== "string") return;
      let parsed;
      try { parsed = JSON.parse(entry[2]); } catch { return; }
      const threads = parsed && parsed[0] && Array.isArray(parsed[0][0]) ? parsed[0][0] : null;
      if (!threads) return;
      threads.forEach((t) => {
        if (!Array.isArray(t)) return;
        const meta = t[19] && Array.isArray(t[19][0]) ? t[19][0] : [];
        const msgs = t[19] && Array.isArray(t[19][1]) ? t[19][1] : [];
        const lastMsg = msgs.length ? msgs[msgs.length - 1] : null;
        const senderArr = lastMsg && Array.isArray(lastMsg[1]) ? lastMsg[1] : [];
        const senderName = typeof senderArr[2] === "string" ? senderArr[2].trim() : "";
        const senderEmail = typeof senderArr[1] === "string" ? senderArr[1].trim() : "";
        const allLabels = new Set();
        msgs.forEach((mm) => {
          if (mm && Array.isArray(mm[3])) mm[3].forEach((lbl) => allLabels.add(lbl));
        });
        const subj = (typeof meta[1] === "string" ? meta[1] : (typeof t[3] === "string" ? t[3] : "")).trim();
        const snip = (typeof meta[2] === "string" ? meta[2] : "").trim();
        const ts = meta[3] || (lastMsg && lastMsg[2]) || t[12] || 0;
        const rawThreadId = (typeof meta[0] === "string" ? meta[0] : (typeof t[1] === "string" ? t[1] : ""));
        if (!senderName && !senderEmail && !subj) return;
        out.push({
          sender: senderName || senderEmail || "(unknown)",
          senderEmail: senderEmail || "",
          subject: subj || "(no subject)",
          snippet: snip,
          date: formatShortEpoch(ts),
          unread: allLabels.has("^u"),
          starred: allLabels.has("^t"),
          href: threadIdToHref(rawThreadId),
          section: sIdx,
          source: "boot",
        });
      });
    });
    return out;
  };

  const ATOM_FOLDERS = [
    { label: "Inbox", hash: "#inbox" },
    { label: "Starred", hash: "#starred" },
    { label: "Snoozed", hash: "#snoozed" },
    { label: "Sent", hash: "#sent" },
    { label: "Drafts", hash: "#drafts" },
    { label: "Important", hash: "#imp" },
  ];

  const getCurrentFolderHash = () => {
    const h = (location.hash || "#inbox").toLowerCase();
    for (const f of ATOM_FOLDERS) {
      if (h === f.hash || h.startsWith(f.hash + "/")) return f.hash;
    }
    return "#inbox";
  };

  const flashPreview = {
    overlay: null,
    hideTimer: null,
    lastCapture: 0,
    dismissed: false,
    liveMode: false,
    bootItems: [],
    atomItems: [],
    liveItems: [],
    selectedKeys: new Set(),
    bootHooked: false,
    viewMode: "list",
    pageInfo: { text: "", newerDisabled: true, olderDisabled: true },
    lastThreadSig: "",
    listEl: null,
    statusEl: null,
    pillEl: null,
    inboxCountEl: null,
    navEls: {},
    actionBarEl: null,
    abNoteEl: null,
    noteEl: null,
    closeBtnEl: null,
    pagerTextEl: null,
    pagerNewerBtn: null,
    pagerOlderBtn: null,

    hookBootData() {
      if (this.bootHooked) return;
      this.bootHooked = true;
      const w = (typeof unsafeWindow !== "undefined" && unsafeWindow) ? unsafeWindow : window;
      const self = this;
      const handlePayload = (payload) => {
        if (!payload || typeof payload !== "object" || !payload.a6jdv) return;
        const items = parseBootA6jdv(payload.a6jdv);
        if (!items.length) return;
        self.bootItems = items;
        if (self.overlay && self.listEl && !self.liveItems.length) {
          self.renderRows(self.listEl, self.atomItems, items);
          const unreadCt = self.atomItems.length || items.filter((x) => x.unread).length;
          if (self.inboxCountEl && unreadCt) self.inboxCountEl.textContent = String(unreadCt);
          if (self.pillEl && !self.atomItems.length) self.pillEl.textContent = items.length + " loaded (boot)";
          if (self.statusEl && !self.atomItems.length) {
            self.statusEl.textContent = "Showing " + items.length + " threads from Gmail boot data · checking Atom…";
          }
        }
      };
      const wrapFn = (fn) => {
        if (typeof fn !== "function" || fn.__zmBootWrapped) return fn;
        const wrapped = function (...args) {
          try { handlePayload(args[0]); } catch { /* never interfere with Gmail */ }
          return fn.apply(this, args);
        };
        wrapped.__zmBootWrapped = true;
        return wrapped;
      };
      try {
        let current = wrapFn(w._GM_setData);
        Object.defineProperty(w, "_GM_setData", {
          configurable: true,
          enumerable: true,
          get() { return current; },
          set(fn) { current = wrapFn(fn); },
        });
      } catch {
        if (typeof w._GM_setData === "function") {
          try { w._GM_setData = wrapFn(w._GM_setData); } catch { /* ignore */ }
        }
      }
    },

    loadCache() {
      const data = storage.get(getFlashCacheKey(), []);
      return Array.isArray(data) ? data : [];
    },

    capture(main, force = false) {
      if ((!pref.flashPreview && !pref.atomEqual) || !pref.master) return;
      if ($(".iY", main)) return;
      const now = Date.now();
      if (!force && now - this.lastCapture < 1500) return;
      const rows = $$("tr.zA", main).slice(0, 50);
      if (!rows.length) return;
      this.lastCapture = now;
      const items = rows.map((tr, idx) => {
        const senderEl = $(".yW .zF, .yW .yP, .yX .zF, .yX .yP, .yX [email], [email]", tr);
        const subjEl = $(".bog > span, .bog, .y6 > span", tr);
        const snipEl = $(".y2", tr);
        const dateEl = $(".xW span[title], .xW span", tr);
        const threadEl = $("[data-legacy-thread-id]", tr);
        const threadId = threadEl ? threadEl.getAttribute("data-legacy-thread-id") : "";
        const rawSender = senderEl
          ? ((senderEl.textContent || "").trim() || (senderEl.getAttribute("name") || "").trim() || (senderEl.getAttribute("email") || "").trim())
          : "";
        const rawSubj = subjEl ? (subjEl.textContent || "").trim() : "";
        const rawSnip = snipEl ? snipEl.textContent.replace(/^\s*[-—]\s*/, "").trim() : "";
        const shortDate = dateEl ? (dateEl.textContent || dateEl.getAttribute("title") || "").trim() : "";
        const rawEmail = senderEl ? (senderEl.getAttribute("email") || "").trim() : "";
        const fullDate = dateEl ? (dateEl.getAttribute("title") || shortDate).trim() : shortDate;
        return {
          sender: rawSender,
          senderEmail: rawEmail,
          subject: rawSubj,
          snippet: rawSnip,
          date: shortDate,
          fullDate,
          unread: tr.classList.contains("zE"),
          starred: !!$(".T-KT-Jp, [aria-label='Starred']", tr),
          href: threadId ? (getCurrentFolderHash() + "/" + threadId) : "",
          rowIndex: idx,
          threadId,
          source: "live",
        };
      }).filter((x) => x.sender && x.subject);

      const dj = $(".Dj", main);
      const djText = dj ? (dj.textContent || "").replace(/\s+/g, " ").trim() : "";
      const hashPageMatch = (location.hash || "").match(/\/p(\d+)$/i);
      const currentPage = hashPageMatch ? parseInt(hashPageMatch[1], 10) : 1;
      const rangeMatch = djText.match(/([\d,]+)\s*[–-]\s*([\d,]+)\s+of\s+(?:about\s+)?([\d,]+)/i);
      const parseNum = (s) => parseInt((s || "0").replace(/,/g, ""), 10);
      const startNum = rangeMatch ? parseNum(rangeMatch[1]) : (currentPage > 1 ? 2 : 1);
      const endNum = rangeMatch ? parseNum(rangeMatch[2]) : items.length;
      const totalNum = rangeMatch ? parseNum(rangeMatch[3]) : items.length;
      const newerBtn = $("[aria-label='Newer'], [data-tooltip='Newer']", main) || $("[aria-label='Newer'], [data-tooltip='Newer']");
      const olderBtn = $("[aria-label='Older'], [data-tooltip='Older']", main) || $("[aria-label='Older'], [data-tooltip='Older']");
      const newerBtnOk = !!(newerBtn && newerBtn.getAttribute("aria-disabled") !== "true" && !newerBtn.disabled);
      const olderBtnOk = !!(olderBtn && olderBtn.getAttribute("aria-disabled") !== "true" && !olderBtn.disabled);
      this.pageInfo = {
        text: djText || (items.length ? ("Page " + currentPage) : ""),
        currentPage,
        newerDisabled: !(newerBtnOk || currentPage > 1 || startNum > 1),
        olderDisabled: !(olderBtnOk || (totalNum > 0 && endNum < totalNum)),
      };
      if (items.length) {
        if (pref.flashPreview && getCurrentFolderHash() === "#inbox") {
          storage.set(getFlashCacheKey(), items.slice(0, 35));
        }
        this.liveItems = items;
        if (pref.atomEqual && this.overlay && this.listEl && this.viewMode === "list") {
          this.liveMode = true;
          this.syncChromeState();
          this.renderRows(this.listEl, [], items);
        }
      }
    },

    syncChromeState() {
      if (!this.overlay) return;
      const folderHash = getCurrentFolderHash();
      Object.entries(this.navEls).forEach(([hash, node]) => {
        node.classList.toggle("active", hash === folderHash);
      });
      if (this.liveMode) {
        const unreadCt = this.liveItems.filter((x) => x.unread).length;
        if (this.inboxCountEl && folderHash === "#inbox") {
          this.inboxCountEl.textContent = unreadCt ? String(unreadCt) : "";
        }
        if (this.pillEl) {
          this.pillEl.textContent = "Atom-Equal · live";
        }
        if (this.statusEl) {
          const sel = this.selectedKeys.size;
          const folderName = (ATOM_FOLDERS.find((f) => f.hash === folderHash)?.label || "Inbox");
          this.statusEl.textContent = sel
            ? sel + " selected"
            : folderName + " · " + this.liveItems.length + " messages";
        }
        if (this.abNoteEl) {
          this.abNoteEl.textContent = "Atom-Equal";
        }
        if (this.noteEl) {
          this.noteEl.textContent = "Atom-Equal UI · live Gmail session";
        }
        if (this.closeBtnEl) {
          this.closeBtnEl.textContent = "Show Gmail";
        }
        if (this.pagerTextEl) {
          this.pagerTextEl.textContent = this.viewMode === "list" ? (this.pageInfo.text || "") : "";
        }
        if (this.pagerNewerBtn) {
          this.pagerNewerBtn.style.display = this.viewMode === "list" ? "" : "none";
          this.pagerNewerBtn.disabled = !!this.pageInfo.newerDisabled;
        }
        if (this.pagerOlderBtn) {
          this.pagerOlderBtn.style.display = this.viewMode === "list" ? "" : "none";
          this.pagerOlderBtn.disabled = !!this.pageInfo.olderDisabled;
        }
      }
    },

    runGmailToolbarAction(actCode) {
      const main = $("[role='main']");
      if (!main) return;
      if (this.viewMode === "thread") {
        const btn = $("[gh='tm'] [act='" + actCode + "'], [gh='mtb'] [act='" + actCode + "'], .G-atb [act='" + actCode + "']");
        if (btn) {
          btn.click();
          const labels = { "7": "Archived", "9": "Reported spam", "10": "Deleted", "1": "Marked read", "2": "Marked unread", "290": "Snoozed" };
          if (labels[actCode]) toast(labels[actCode]);
        }
        if (actCode === "7" || actCode === "9" || actCode === "10") {
          this.viewMode = "list";
          this.lastThreadSig = "";
          location.hash = getCurrentFolderHash();
        }
        return;
      }
      const rows = $$("tr.zA", main);
      let checkedAny = false;
      rows.forEach((tr, idx) => {
        const threadEl = $("[data-legacy-thread-id]", tr);
        const tid = threadEl ? threadEl.getAttribute("data-legacy-thread-id") : ("idx:" + idx);
        if (!this.selectedKeys.has(tid)) return;
        const cb = $("[role='checkbox'], .oZ-jc", tr);
        if (cb && cb.getAttribute("aria-checked") !== "true") {
          cb.click();
          checkedAny = true;
        } else if (cb) {
          checkedAny = true;
        }
      });
      if (!checkedAny) return;
      setTimeout(() => {
        const btn = $("[gh='tm'] [act='" + actCode + "'], .G-atb [act='" + actCode + "']");
        if (btn) {
          btn.click();
          const labels = { "7": "Archived", "9": "Reported spam", "10": "Deleted", "1": "Marked read", "2": "Marked unread", "290": "Snoozed" };
          if (labels[actCode]) toast(labels[actCode]);
        }
        this.selectedKeys.clear();
        setTimeout(() => {
          const m = $("[role='main']");
          if (m) this.capture(m, true);
        }, 450);
      }, 80);
    },

    renderRowEl(it) {
      const key = it.threadId || ("idx:" + it.rowIndex);
      const isSelected = this.liveMode && this.selectedKeys.has(key);
      const row = el(it.href ? "a" : "div",
        "zm-flash-row" + (it.unread ? " unread" : "") + (isSelected ? " selected" : "")
      );
      if (it.href) {
        row.href = it.href;
        row.addEventListener("click", (e) => {
          if (e.target && e.target.closest(".zm-flash-chk, .zm-flash-star, .zm-otp-chip")) {
            e.preventDefault();
            return;
          }
          if (this.liveMode) {
            // Stay inside Atom UI — sweep() renders the opened thread inline
            this.viewMode = "thread";
            this.lastThreadSig = "";
            if (this.statusEl) this.statusEl.textContent = "Opening message…";
          }
        });
      }
      const chk = el("span", "zm-flash-chk" + (isSelected ? " checked" : ""), isSelected ? "✓" : "");
      if (this.liveMode && it.source === "live") {
        chk.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (this.selectedKeys.has(key)) this.selectedKeys.delete(key);
          else this.selectedKeys.add(key);
          chk.classList.toggle("checked", this.selectedKeys.has(key));
          chk.textContent = this.selectedKeys.has(key) ? "✓" : "";
          row.classList.toggle("selected", this.selectedKeys.has(key));
          this.syncChromeState();
        });
      }
      row.appendChild(chk);

      const star = svgEl("svg", { viewBox: "0 0 24 24", class: "zm-flash-star" + (it.starred ? " starred" : "") });
      star.appendChild(svgEl("path", {
        d: "M12 3.5l2.6 5.3 5.9.8-4.25 4.1 1 5.8L12 16.75 6.75 19.5l1-5.8L3.5 9.6l5.9-.8z",
        "stroke-width": "1.6", "stroke-linejoin": "round",
      }));
      if (this.liveMode && it.source === "live") {
        star.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          const main = $("[role='main']");
          const rows = main ? $$("tr.zA", main) : [];
          const realRow = rows[it.rowIndex] || rows.find((r) => {
            const te = $("[data-legacy-thread-id]", r);
            return te && it.threadId && te.getAttribute("data-legacy-thread-id") === it.threadId;
          });
          const realStar = realRow ? $(".T-KT, [aria-label='Not starred'], [aria-label='Starred']", realRow) : null;
          if (realStar) {
            realStar.click();
            it.starred = !it.starred;
            star.classList.toggle("starred", it.starred);
            toast(it.starred ? "Starred" : "Unstarred");
          }
        });
      }
      row.appendChild(star);

      const senderDiv = el("div", "zm-flash-sender", it.sender || "(unknown)");
      if (pref.showSenderEmail && it.senderEmail && it.senderEmail !== it.sender) {
        senderDiv.title = it.senderEmail;
        const em = el("span", "zm-flash-snip", " <" + it.senderEmail + ">");
        senderDiv.appendChild(em);
      }
      row.appendChild(senderDiv);
      const main = el("div", "zm-flash-main");
      if (it.live) main.appendChild(el("span", "zm-flash-badge", "NEW"));
      main.appendChild(el("span", "zm-flash-subj", it.subject || "(no subject)"));
      if (pref.otpQuickCopy) {
        const otp = extractOtp((it.subject || "") + " " + (it.snippet || ""));
        if (otp) {
          const chip = el("button", "zm-otp-chip", "Copy " + otp);
          chip.type = "button";
          chip.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            copyText(otp).then((ok) => toast(ok ? ("Copied code " + otp) : "Copy failed"));
          });
          main.appendChild(document.createTextNode(" "));
          main.appendChild(chip);
        }
      }
      if (it.snippet) main.appendChild(el("span", "zm-flash-snip", " - " + it.snippet));
      row.appendChild(main);
      const dateDiv = el("div", "zm-flash-date", it.date || "");
      if (it.fullDate || it.date) dateDiv.title = it.fullDate || it.date;
      row.appendChild(dateDiv);
      return row;
    },

    renderRows(listEl, atomItems, baseItems) {
      clearEl(listEl);
      const seen = new Set();
      const liveRows = [];
      atomItems.forEach((it) => {
        const key = (it.sender + "|" + it.subject).toLowerCase();
        if (!seen.has(key)) { seen.add(key); liveRows.push({ ...it, live: true }); }
      });
      const restRows = [];
      baseItems.forEach((it) => {
        const key = (it.sender + "|" + it.subject + "|" + (it.threadId || "")).toLowerCase();
        if (!seen.has(key)) { seen.add(key); restRows.push({ ...it, live: false }); }
      });
      if (!liveRows.length && !restRows.length) {
        listEl.appendChild(el("div", "zm-flash-empty",
          "No messages in this view yet."
        ));
        return;
      }
      const hasMultiSections = restRows.some((x) => x.section === 0) && restRows.some((x) => x.section === 1);
      const addSection = (title, rows) => {
        if (!rows.length) return;
        const wrap = el("div", "zm-flash-section-wrap");
        const hdr = el("div", "zm-flash-section");
        hdr.appendChild(el("span", null, "⌄"));
        hdr.appendChild(el("span", null, title));
        wrap.appendChild(hdr);
        rows.forEach((it) => wrap.appendChild(this.renderRowEl(it)));
        listEl.appendChild(wrap);
      };
      if (hasMultiSections) {
        const sec0 = restRows.filter((x) => x.section === 0);
        const sec1 = restRows.filter((x) => x.section !== 0);
        if (liveRows.length) addSection("New (Atom)", liveRows);
        addSection("Important", sec0);
        addSection("Everything else", sec1);
      } else {
        const folderLabel = (ATOM_FOLDERS.find((f) => f.hash === getCurrentFolderHash())?.label || "Inbox");
        addSection(this.liveMode ? folderLabel : "Inbox", [...liveRows, ...restRows]);
      }
    },

    renderThread(conv) {
      if (!this.overlay || !this.listEl || !conv) return;
      const subjEl = $("h2.hP, .ha h2", conv);
      const subject = subjEl ? (subjEl.textContent || "").trim() : "(no subject)";
      const bodies = $$(".a3s.aiL", conv);
      const sig = location.hash + "|" + subject + "|" + bodies.length;
      if (this.viewMode === "thread" && sig === this.lastThreadSig) return;
      this.viewMode = "thread";
      this.liveMode = true;
      this.lastThreadSig = sig;
      this.syncChromeState();
      if (this.statusEl) {
        this.statusEl.textContent = bodies.length + (bodies.length === 1 ? " message" : " messages");
      }

      clearEl(this.listEl);
      const head = el("div", "zm-flash-thread-head");
      const backBtn = el("button", "zm-flash-back-btn", "← Back");
      backBtn.type = "button";
      backBtn.addEventListener("click", () => {
        this.viewMode = "list";
        this.lastThreadSig = "";
        location.hash = getCurrentFolderHash();
        if (this.liveItems.length && this.listEl) {
          this.renderRows(this.listEl, [], this.liveItems);
          this.syncChromeState();
        }
      });
      head.appendChild(backBtn);
      head.appendChild(el("h2", "zm-flash-thread-subj", subject));
      this.listEl.appendChild(head);

      const cards = $$(".adn", conv);
      const sources = cards.length ? cards : bodies.map((b) => b.closest(".h7, .gs") || b.parentElement);
      sources.forEach((card) => {
        if (!card) return;
        const bodyEl = $(".a3s.aiL", card) || (card.classList && card.classList.contains("a3s") ? card : null);
        if (!bodyEl) return;
        const sEl = $(".gD", card);
        const dEl = $(".g3", card);
        const msg = el("div", "zm-flash-msg");
        const meta = el("div", "zm-flash-msg-meta");
        meta.appendChild(el("span", "zm-flash-msg-sender", (sEl ? sEl.textContent : "").trim() || "(unknown)"));
        const email = sEl ? (sEl.getAttribute("email") || "").trim() : "";
        if (email) meta.appendChild(el("span", "zm-flash-msg-email", "<" + email + ">"));
        meta.appendChild(el("span", "zm-flash-msg-date", (dEl ? (dEl.getAttribute("title") || dEl.textContent) : "").trim()));
        msg.appendChild(meta);

        const clone = bodyEl.cloneNode(true);
        clone.querySelectorAll("script").forEach((s) => s.remove());
        clone.querySelectorAll("*").forEach((n) => {
          Array.from(n.attributes).forEach((attr) => {
            if (/^on/i.test(attr.name)) n.removeAttribute(attr.name);
          });
        });
        const bodyWrap = el("div", "zm-flash-msg-body");
        bodyWrap.appendChild(clone);
        safely("atomCleanLinks", () => cleanLinksIn(bodyWrap));
        safely("atomScanImages", () => scanImages(bodyWrap));
        msg.appendChild(bodyWrap);
        this.listEl.appendChild(msg);
      });

      const replyBox = el("div", "zm-flash-reply-box");
      const ta = el("textarea", "zm-flash-reply-ta");
      ta.placeholder = "Write a quick reply… (Ctrl+Enter to send)";
      const sendReply = () => {
        const text = ta.value.trim();
        if (!text) return;
        const realConv = $("[role='main'] .iY");
        if (!realConv) { toast("Open message in Gmail to reply"); return; }
        const openReply = () => {
          const rBtn = $("[aria-label='Reply'], .ams.bkH, span[role='link'].ams", realConv);
          if (rBtn) rBtn.click();
        };
        if (!$("[role='textbox'][aria-label*='Message Body' i], .Am.Al.editable", realConv)) {
          openReply();
        }
        sendBtn.disabled = true;
        sendBtn.textContent = "Sending…";
        let tries = 0;
        const waitBox = setInterval(() => {
          tries += 1;
          const editor = $("[role='textbox'][aria-label*='Message Body' i], .Am.Al.editable", realConv) ||
            $("[role='textbox'][aria-label*='Message Body' i], .Am.Al.editable");
          if (editor) {
            clearInterval(waitBox);
            editor.focus();
            editor.textContent = text;
            editor.dispatchEvent(new Event("input", { bubbles: true }));
            setTimeout(() => {
              const gSend = $("[role='button'][aria-label^='Send' i], .T-I.J-J5-Ji.aoO.v7.T-I-atl.L3", realConv) ||
                $("[role='button'][aria-label^='Send' i], .T-I.J-J5-Ji.aoO.v7.T-I-atl.L3");
              if (gSend) {
                gSend.click();
                ta.value = "";
                toast("Reply sent");
              } else {
                toast("Reply drafted — open in Gmail to send");
              }
              sendBtn.disabled = false;
              sendBtn.textContent = "Send";
            }, 180);
          } else if (tries > 20) {
            clearInterval(waitBox);
            sendBtn.disabled = false;
            sendBtn.textContent = "Send";
            toast("Couldn't open reply box — try opening in Gmail");
          }
        }, 120);
      };
      ta.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          sendReply();
        }
      });
      const replyBar = el("div", "zm-flash-reply-bar");
      const sendBtn = el("button", "zm-flash-send-btn", "Send");
      sendBtn.type = "button";
      sendBtn.addEventListener("click", sendReply);
      const replyGmail = el("button", "zm-flash-back-btn", "Open full Gmail thread");
      replyGmail.type = "button";
      replyGmail.addEventListener("click", () => this.hide(true, true));
      const copyMdBtn = el("button", "zm-flash-back-btn", "Copy Markdown");
      copyMdBtn.type = "button";
      copyMdBtn.addEventListener("click", () => safely("copyMd", copyThreadAsMarkdown));
      replyBar.appendChild(sendBtn);
      replyBar.appendChild(copyMdBtn);
      replyBar.appendChild(replyGmail);
      replyBox.appendChild(ta);
      replyBox.appendChild(replyBar);
      this.listEl.appendChild(replyBox);
    },

    async fetchAtom() {
      const acct = getAccountIndex();
      try {
        const res = await fetch("/mail/u/" + acct + "/feed/atom", {
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!res.ok) return { ok: false, items: [] };
        const text = await res.text();
        const doc = new DOMParser().parseFromString(text, "application/xml");
        if (doc.querySelector("parsererror")) return { ok: false, items: [] };
        const entries = Array.from(doc.querySelectorAll("entry"));
        const items = entries.slice(0, 20).map((entry) => {
          const title = (entry.querySelector("title")?.textContent || "").trim();
          const summary = (entry.querySelector("summary")?.textContent || "").trim();
          const authorName = (entry.querySelector("author > name")?.textContent || "").trim();
          const authorEmail = (entry.querySelector("author > email")?.textContent || "").trim();
          const issued = (entry.querySelector("issued, modified")?.textContent || "").trim();
          const link = entry.querySelector("link[href]")?.getAttribute("href") || "";
          let date = issued;
          if (issued) {
            const d = new Date(issued);
            if (!Number.isNaN(d.getTime())) date = d.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
          }
          return {
            sender: authorName || authorEmail || "(unknown)",
            subject: title,
            snippet: summary,
            date,
            unread: true,
            href: link,
          };
        });
        return { ok: true, items };
      } catch {
        return { ok: false, items: [] };
      }
    },

    show({ live = false } = {}) {
      const wantOverlay = pref.master && (pref.flashPreview || pref.atomEqual);
      if (!wantOverlay || this.dismissed || this.overlay) return;
      if (!live && !pref.atomEqual && ($("[role='main'] tr.zA") || $("[role='main'] .iY"))) return;
      // When atomEqual is on, allow mounting for both list and thread views

      this.liveMode = live || (pref.atomEqual && this.liveItems.length > 0);
      const overlay = el("div");
      overlay.id = "zm-flash-overlay";

      // Top bar (exact same Atom/Flash header)
      const topbar = el("div", "zm-flash-topbar");
      const leftBrand = el("div", "zm-flash-left-brand");
      const burgerBtn = el("button", "zm-flash-burger-btn");
      burgerBtn.type = "button";
      burgerBtn.title = "Toggle sidebar";
      burgerBtn.setAttribute("aria-label", "Toggle sidebar");
      const burger = svgEl("svg", { viewBox: "0 0 24 24", class: "zm-flash-burger" });
      burger.appendChild(svgEl("path", { d: "M3 6h18v2H3V6zm0 5h18v2H3v-2zm0 5h18v2H3v-2z" }));
      burgerBtn.appendChild(burger);
      burgerBtn.addEventListener("click", () => {
        overlay.classList.toggle("zm-nav-collapsed");
      });
      leftBrand.appendChild(burgerBtn);
      const logo = svgEl("svg", { viewBox: "0 0 48 48", class: "zm-flash-logo" });
      logo.appendChild(svgEl("path", {
        d: "M38.61 20.63A15 15 0 1 1 27.38 9.39",
        fill: "none", stroke: "currentColor", "stroke-width": "3.8", "stroke-linecap": "round",
      }));
      logo.appendChild(svgEl("path", {
        d: "M16.5 20.5 24 28.5 31.5 20.5",
        fill: "none", stroke: "currentColor", "stroke-width": "3.2",
        "stroke-linecap": "round", "stroke-linejoin": "round",
      }));
      leftBrand.appendChild(logo);
      leftBrand.appendChild(el("span", "zm-flash-wordmark", "Gmail"));
      topbar.appendChild(leftBrand);

      const searchBox = el("div", "zm-flash-search");
      const searchSvg = svgEl("svg", { viewBox: "0 0 24 24" });
      searchSvg.appendChild(svgEl("path", {
        d: "M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z",
      }));
      searchBox.appendChild(searchSvg);
      const searchInput = el("input", "zm-flash-search-input");
      searchInput.type = "search";
      searchInput.placeholder = "Search mail";
      searchInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          const q = searchInput.value.trim();
          if (q) location.hash = "#search/" + encodeURIComponent(q);
        }
      });
      searchBox.appendChild(searchInput);
      topbar.appendChild(searchBox);

      const topActions = el("div", "zm-flash-top-actions");
      const pill = el("span", "zm-flash-pill", this.liveMode ? "Atom-Equal · live" : "Loading Gmail…");
      topActions.appendChild(pill);
      const aboutBtn = el("button", "zm-flash-link", "What is Atom?");
      aboutBtn.type = "button";
      aboutBtn.addEventListener("click", () => showAtomInfoModal({ confirm: false }));
      topActions.appendChild(aboutBtn);
      const gearBtn = el("button", "zm-flash-gear-btn");
      gearBtn.type = "button";
      gearBtn.title = "Zenmail settings (Ctrl+S)";
      gearBtn.setAttribute("aria-label", "Zenmail settings");
      gearBtn.appendChild(pref.mascot ? MASCOT_SVG() : ATOM_GLYPH_SVG());
      gearBtn.addEventListener("click", () => panel.toggle());
      topActions.appendChild(gearBtn);
      const closeBtn = el("button", "zm-flash-close", pref.atomEqual ? "Show Gmail" : "Hide preview");
      closeBtn.type = "button";
      closeBtn.addEventListener("click", () => this.hide(true, true));
      topActions.appendChild(closeBtn);
      topbar.appendChild(topActions);
      overlay.appendChild(topbar);

      // Shell: left sidebar + main inbox card
      const shell = el("div", "zm-flash-shell");
      const nav = el("div", "zm-flash-nav");
      const compose = el("button", "zm-flash-compose interactive");
      compose.type = "button";
      const pen = svgEl("svg", { viewBox: "0 0 24 24" });
      pen.appendChild(svgEl("path", { d: "M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1.003 1.003 0 0 0 0-1.42l-2.34-2.34a1.003 1.003 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.84-1.82z" }));
      compose.appendChild(pen);
      compose.appendChild(el("span", null, "Compose"));
      compose.addEventListener("click", () => {
        const realBtn = $("[gh='cm'], .T-I.T-I-KE.L3");
        this.hide(false, true);
        if (realBtn) realBtn.click();
      });
      nav.appendChild(compose);

      const cached = this.loadCache();
      const initialItems = this.liveItems.length ? this.liveItems : (this.bootItems.length ? this.bootItems : cached);
      const initialUnread = initialItems.filter((x) => x.unread).length;
      this.navEls = {};
      let inboxCount = null;
      const curHash = getCurrentFolderHash();
      ATOM_FOLDERS.forEach((f) => {
        const item = el("button", "zm-flash-nav-item interactive" + (curHash === f.hash ? " active" : ""));
        item.type = "button";
        item.appendChild(el("span", null, f.label));
        if (f.hash === "#inbox") {
          inboxCount = el("span", "zm-flash-nav-count", initialUnread ? String(initialUnread) : "");
          item.appendChild(inboxCount);
        }
        item.addEventListener("click", () => {
          this.selectedKeys.clear();
          this.viewMode = "list";
          this.lastThreadSig = "";
          location.hash = f.hash;
          this.syncChromeState();
          setTimeout(() => {
            const m = $("[role='main']");
            if (m) this.capture(m, true);
          }, 350);
        });
        this.navEls[f.hash] = item;
        nav.appendChild(item);
      });

      const note = el("div", "zm-flash-nav-note",
        this.liveMode
          ? "Atom-Equal UI · live Gmail session"
          : "Zenmail Flash Preview · Read-only snapshot while Gmail finishes loading."
      );
      nav.appendChild(note);
      shell.appendChild(nav);

      const mainPane = el("div", "zm-flash-mainpane");
      const actionBar = el("div", "zm-flash-actionbar interactive");
      const mkAction = (label, actCode) => {
        const b = el("button", "zm-flash-ab-btn", label);
        b.type = "button";
        b.addEventListener("click", () => this.runGmailToolbarAction(actCode));
        return b;
      };
      actionBar.appendChild(mkAction("Archive", "7"));
      actionBar.appendChild(mkAction("Report spam", "9"));
      actionBar.appendChild(mkAction("Delete", "10"));
      actionBar.appendChild(el("span", "zm-flash-ab-sep"));
      actionBar.appendChild(mkAction("Mark read", "1"));
      actionBar.appendChild(mkAction("Mark unread", "2"));
      actionBar.appendChild(mkAction("Snooze", "290"));
      actionBar.appendChild(el("span", "zm-flash-ab-sep"));
      const refBtn = el("button", "zm-flash-ab-btn", "Refresh");
      refBtn.type = "button";
      refBtn.addEventListener("click", () => {
        const realRef = $("[aria-label='Refresh'], [data-tooltip='Refresh'], .T-I-ax7[gh='r']");
        if (realRef) realRef.click();
        setTimeout(() => {
          const m = $("[role='main']");
          if (m) this.capture(m, true);
        }, 500);
      });
      actionBar.appendChild(refBtn);
      const abNote = el("span", "zm-flash-ab-note", this.liveMode ? "Atom-Equal" : "Read-only preview");
      actionBar.appendChild(abNote);
      mainPane.appendChild(actionBar);

      const subbar = el("div", "zm-flash-subbar");
      const selectAllChk = el("span", "zm-flash-chk");
      selectAllChk.title = "Select all";
      selectAllChk.addEventListener("click", () => {
        if (!this.liveMode || this.viewMode !== "list") return;
        const allKeys = this.liveItems.map((it) => it.threadId || ("idx:" + it.rowIndex));
        const allSelected = allKeys.length > 0 && allKeys.every((k) => this.selectedKeys.has(k));
        if (allSelected) {
          this.selectedKeys.clear();
          selectAllChk.classList.remove("checked");
          selectAllChk.textContent = "";
        } else {
          allKeys.forEach((k) => this.selectedKeys.add(k));
          selectAllChk.classList.add("checked");
          selectAllChk.textContent = "✓";
        }
        if (this.listEl) this.renderRows(this.listEl, [], this.liveItems);
        this.syncChromeState();
      });
      subbar.appendChild(selectAllChk);
      const status = el("span", "zm-flash-status",
        this.liveMode
          ? (initialItems.length + " messages")
          : "Checking unread Atom feed while Gmail loads…"
      );
      subbar.appendChild(status);

      const pager = el("div", "zm-flash-pager");
      const pagerText = el("span", null, this.pageInfo.text || "");
      const pagerNewer = el("button", "zm-flash-pager-btn", "‹");
      pagerNewer.type = "button";
      pagerNewer.title = "Newer";
      pagerNewer.setAttribute("aria-label", "Newer");
      pagerNewer.disabled = !!this.pageInfo.newerDisabled;
      pagerNewer.addEventListener("click", () => {
        this.selectedKeys.clear();
        const b = $("[role='main'] [aria-label='Newer'], [aria-label='Newer'], [data-tooltip='Newer']");
        if (b && b.getAttribute("aria-disabled") !== "true" && !b.disabled) {
          b.click();
        } else {
          const cur = this.pageInfo.currentPage || 1;
          const base = getCurrentFolderHash();
          location.hash = cur > 2 ? (base + "/p" + (cur - 1)) : base;
        }
        setTimeout(() => {
          const m = $("[role='main']");
          if (m) this.capture(m, true);
        }, 650);
      });
      const pagerOlder = el("button", "zm-flash-pager-btn", "›");
      pagerOlder.type = "button";
      pagerOlder.title = "Older";
      pagerOlder.setAttribute("aria-label", "Older");
      pagerOlder.disabled = !!this.pageInfo.olderDisabled;
      pagerOlder.addEventListener("click", () => {
        this.selectedKeys.clear();
        const b = $("[role='main'] [aria-label='Older'], [aria-label='Older'], [data-tooltip='Older']");
        if (b && b.getAttribute("aria-disabled") !== "true" && !b.disabled) {
          b.click();
        } else {
          const cur = this.pageInfo.currentPage || 1;
          // On multi-section Important-first inbox, Gmail paginates cleanly via #imp/p2 or #inbox/p2
          const base = getCurrentFolderHash();
          location.hash = base + "/p" + (cur + 1);
        }
        setTimeout(() => {
          const m = $("[role='main']");
          if (m) this.capture(m, true);
        }, 650);
      });
      pager.appendChild(pagerText);
      pager.appendChild(pagerNewer);
      pager.appendChild(pagerOlder);
      subbar.appendChild(pager);
      mainPane.appendChild(subbar);

      const listEl = el("div", "zm-flash-list");
      this.renderRows(listEl, this.liveMode ? [] : this.atomItems, initialItems);
      mainPane.appendChild(listEl);

      shell.appendChild(mainPane);
      overlay.appendChild(shell);

      (document.body || document.documentElement).appendChild(overlay);
      this.overlay = overlay;
      this.listEl = listEl;
      this.statusEl = status;
      this.pillEl = pill;
      this.inboxCountEl = inboxCount;
      this.actionBarEl = actionBar;
      this.abNoteEl = abNote;
      this.noteEl = note;
      this.closeBtnEl = closeBtn;
      this.pagerTextEl = pagerText;
      this.pagerNewerBtn = pagerNewer;
      this.pagerOlderBtn = pagerOlder;

      if (this.liveMode) {
        this.syncChromeState();
        return;
      }

      if (this.bootItems.length) {
        pill.textContent = this.bootItems.length + " loaded (boot)";
        status.textContent = "Showing " + this.bootItems.length + " threads from Gmail boot data · checking Atom…";
      }

      if (!pref.atomEqual) {
        // Safety auto-hide only in Flash Preview mode
        this.hideTimer = setTimeout(() => this.hide(true, true), 15000);
      }

      this.fetchAtom().then(({ ok, items }) => {
        if (!this.overlay || this.liveMode) return;
        this.atomItems = ok ? items : [];
        const base = this.liveItems.length ? this.liveItems : (this.bootItems.length ? this.bootItems : cached);
        if (ok) {
          this.renderRows(listEl, items, base);
          if (items.length && inboxCount) inboxCount.textContent = String(items.length);
          pill.textContent = items.length + " unread (Atom)";
          status.textContent = items.length + " unread from Atom (read-only)" +
            (this.bootItems.length ? " + Gmail boot data" : "") + " · waiting for Gmail…";
        } else {
          pill.textContent = this.bootItems.length ? "Boot preview" : "Cached preview";
          status.textContent = (this.bootItems.length
            ? "Showing Gmail boot data"
            : "Showing cached inbox") + " (Atom unavailable) · waiting for Gmail…";
        }
      });
    },

    hide(manual = false, force = false) {
      if (manual) this.dismissed = true;
      if (this.hideTimer) { clearTimeout(this.hideTimer); this.hideTimer = null; }
      if (!force && pref.atomEqual && !$("[role='main'] .iY") && !manual) return;
      if (!this.overlay) return;
      const node = this.overlay;
      this.overlay = null;
      this.listEl = null;
      this.statusEl = null;
      this.pillEl = null;
      this.inboxCountEl = null;
      this.actionBarEl = null;
      this.abNoteEl = null;
      this.noteEl = null;
      this.closeBtnEl = null;
      this.pagerTextEl = null;
      this.pagerNewerBtn = null;
      this.pagerOlderBtn = null;
      node.classList.add("zm-flash-leaving");
      setTimeout(() => node.remove(), 220);
    },
  };

  /* =====================================================================
   * 13. OBSERVERS + BOOTSTRAP
   * ===================================================================== */

  let sweepTimer = null;
  let mailReady = false;
  const pendingMutations = [];

  const scheduleSweep = () => {
    if (sweepTimer !== null) return;
    const delay = mailReady ? 60 : 120;
    sweepTimer = setTimeout(() => {
      sweepTimer = null;
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => safely("sweep", sweep));
      else safely("sweep", sweep);
    }, delay);
  };

  const sweep = () => {
    safely("menuButton", () => menuButton.build());
    safely("cleanup", cleanupSweep);
    if (!pref.master) return;
    const main = $("[role='main']");
    if (!main) return;
    mailReady = true;
    safely("ads", adPass);
    safely("images", () => scanImages(main));
    safely("links", () => cleanLinksIn(main));
    safely("promos", promoPass);
    safely("senderEmail", senderEmailPass);
    safely("otp", otpPass);
    safely("dates", fullDatePass);
    safely("toolbarLabels", toolbarLabelsPass);
    safely("actionBar", actionBarPass);
    safely("inboxPlaceholder", inboxPlaceholderPass);
    safely("search", searchPass);
    const conv = $(".iY", main);
    if (conv) {
      safely("trackerBanner", () => trackerBanner.decorate(conv));
      safely("headerPills", () => decorateHeaderPills(conv));
      safely("attTop", () => attachmentsOnTopPass(conv));
      safely("quotes", () => collapseQuotesPass(conv));
    }
    if (conv) {
      if (pref.atomEqual) {
        safely("atomEqualThread", () => {
          const composing = !!$("[role='dialog'] .aoI, [role='dialog'] .M9");
          if (!composing && !flashPreview.overlay && !flashPreview.dismissed) flashPreview.show({ live: true });
          flashPreview.renderThread(conv);
        });
      } else {
        safely("flashHide", () => flashPreview.hide(false, true));
      }
    } else if ($("tr.zA", main)) {
      if (pref.atomEqual) {
        safely("atomEqualMount", () => {
          const composing = !!$("[role='dialog'] .aoI, [role='dialog'] .M9");
          flashPreview.viewMode = "list";
          flashPreview.lastThreadSig = "";
          if (!composing && !flashPreview.overlay && !flashPreview.dismissed) flashPreview.show({ live: true });
          flashPreview.capture(main);
        });
      } else {
        safely("flashHide", () => flashPreview.hide(false, true));
        safely("flashCapture", () => flashPreview.capture(main));
      }
    }
    safely("favicon", () => favicon.update());
  };

  const menuButton = {
    el: null,
    build() {
      if (this.el && this.el.isConnected) return;
      if (!document.body) return;
      const existing = $("#zm-menu-btn");
      if (existing) {
        existing.classList.remove("zm-btn-fixed");
        this.el = existing;
        return;
      }
      const header = $("header#gb") || $("div[role='banner']") || $("#gb");
      if (!header) return;
      const settingsAnchor = header.querySelector("a[aria-label='Settings'], [data-tooltip='Settings'], .FI, #r6dDqb");
      if (!settingsAnchor || !settingsAnchor.parentElement) {
        // Wait for Gmail to mount the Settings gear instead of falling back over the avatar
        return;
      }
      if (settingsAnchor.closest(".gb_z, .gb_oe, [aria-label*='Google Account' i]")) return;
      const btn = el("button");
      btn.id = "zm-menu-btn";
      btn.type = "button";
      btn.title = "Zenmail settings (Ctrl+S) \u00B7 Commands (Ctrl+K)";
      btn.setAttribute("aria-label", "Zenmail settings");
      btn.appendChild(pref.mascot ? MASCOT_SVG() : ATOM_GLYPH_SVG());
      btn.addEventListener("click", () => panel.toggle());
      // Place cleanly inline just before the Settings gear, never over the account avatar
      settingsAnchor.parentElement.insertBefore(btn, settingsAnchor);
      this.el = btn;
    },
  };

  const initObservers = () => {
    const mo = new MutationObserver((muts) => {
      let relevant = false;
      for (const m of muts) {
        if (m.type === "childList") { relevant = true; break; }
        if (m.type === "attributes" && m.attributeName === "src") { relevant = true; break; }
        if (m.type === "attributes" && (m.attributeName === "aria-label" || m.attributeName === "data-tooltip" || m.attributeName === "title") &&
            m.target && typeof m.target.closest === "function" &&
            m.target.closest(".G-atb, [gh='tm'], [gh='mtb']")) { relevant = true; break; }
      }
      if (relevant) {
        if (pendingMutations.length > 400) pendingMutations.length = 0;
        scheduleSweep();
      }
    });
    mo.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["src", "aria-label", "data-tooltip", "title"],
    });
    window.addEventListener("hashchange", () => scheduleSweep());
  };

  const initHashWatcher = () => {
    const isListView = (hash) =>
      /^#(inbox|starred|snoozed|sent|drafts|imp|spam|trash|scheduled|mute[ds]|all|category\/[a-z]+|label\/[^/]+|search\/.*)$/i.test(hash);
    const MSG_RE = /\/[A-Za-z0-9]{16,}/;
    window.addEventListener("hashchange", () => {
      const hash = location.hash || "";
      if (zenState.active && isListView(hash)) safely("zen-exit", toggleZen);
      if (MSG_RE.test(hash)) {
        setTimeout(scheduleSweep, 400);
        if (pref.scrollToTopOnOpen && pref.master) {
          setTimeout(() => {
            const scroller = $(".Tm:has([role='main'])") || $("[role='main']");
            if (scroller) scroller.scrollTop = 0;
          }, 200);
        }
      }
    });
  };

  const detectDark = () => {
    let dark = false;
    try {
      const probes = [document.body, $(".bkK > .nH"), $(".aeN")].filter(Boolean);
      for (const node of probes) {
        const bg = typeof getComputedStyle === "function"
          ? getComputedStyle(node).backgroundColor : "";
        const m = bg.match(/\d+/g);
        if (!m) continue;
        const nums = m.map(Number);
        if (nums.length >= 3 && (nums.length < 4 || nums[3] > 0)) {
          dark = nums[0] * 0.299 + nums[1] * 0.587 + nums[2] * 0.114 < 128;
          break;
        }
      }
      if (!dark && probes.length === 0) {
        dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
      }
    } catch { /* ignore */ }
    if (document.body) document.documentElement.dataset.zmDarkLive = "1";
    document.documentElement.classList.toggle("zm-dark", dark);
    if (dark !== state.lastDark) {
      state.lastDark = dark;
      saveState();
      applyPrefsToClasses();
    }
  };

  const applyMascotMode = () => {
    safely("mascot", () => {
      const btn = $("#zm-menu-btn");
      if (btn) { clearEl(btn); btn.appendChild(pref.mascot ? MASCOT_SVG() : ATOM_GLYPH_SVG()); }
      const gear = $(".zm-flash-gear-btn");
      if (gear) { clearEl(gear); gear.appendChild(pref.mascot ? MASCOT_SVG() : ATOM_GLYPH_SVG()); }
      const logo = panel.el && panel.el.isConnected ? panel.el.querySelector("header .zm-logo") : null;
      if (logo) logo.replaceWith(LOGO_SVG());
    });
  };

  const registerMenus = () => {
    try {
      GM_registerMenuCommand("Settings", () => panel.openPanel());
      GM_registerMenuCommand("Command palette (Ctrl+K)", () => safely("palette", openCommandPalette));
      GM_registerMenuCommand("Toggle Zenmail", () => {
        setPref("master", !pref.master);
        toast("Zenmail " + (pref.master ? "on" : "off"));
      });
      GM_registerMenuCommand("Mascot mode: toggle", () => {
        setPref("mascot", !pref.mascot);
        applyMascotMode();
        toast(pref.mascot
          ? "Mascot mode ON \u2014 Agetha has the button."
          : "Mascot mode OFF \u2014 classic icon restored.");
      });
      GM_registerMenuCommand("Zen mode (hide inbox)", () => safely("zen", toggleZen));
      GM_registerMenuCommand("Copy thread as Markdown", () => safely("copyMd", copyThreadAsMarkdown));
      GM_registerMenuCommand("Filter from current sender", () => safely("filterSender", filterByCurrentSender));
      GM_registerMenuCommand("Keyboard shortcuts", () => safely("shortcuts", showShortcuts));
      GM_registerMenuCommand("Copy conversation link", copyConversationLink);
    } catch { /* manager without menu support */ }
  };

  const registerValueSync = () => {
    try {
      if (typeof GM_addValueChangeListener === "function") {
        GM_addValueChangeListener(PREFS_KEY, (_k, _old, nv, remote) => {
          if (!remote) return;
          userPrefs = sanitizePrefs(nv || {});
          applyPrefsToClasses();
          scheduleSweep();
        });
      }
    } catch { /* ignore */ }
  };

  const boot = () => {
    log("v" + ZM_VERSION + " starting");
    safely("imgHook", hookImageSrc);
    safely("flashBootHook", () => flashPreview.hookBootData());
    safely("style", () => styleManager.init());

    applyPrefsToClasses();
    safely("observers", initObservers);
    safely("keyboard", () => keyboard.init());
    safely("hash", initHashWatcher);
    safely("copyCleaner", initCopyCleaner);
    safely("linkHoverCheck", initLinkHoverCheck);

    whenReady("body", 60000).then((body) => {
      if (!body) { warn("no <body> within 60s; UI not built"); return; }
      safely("flashShow", () => flashPreview.show());
      safely("favicon", () => favicon.init());
      safely("whatsNew", () => whatsNew.check());
      safely("menuButton", () => menuButton.build());
      safely("panelPrebuild", () => panel.build());
      safely("sweep", sweep);
    });

    let darkFast = 60;
    const darkTimer = setInterval(() => {
      detectDark();
      if (darkFast > 0) darkFast -= 1;
      else clearInterval(darkTimer);
    }, 1000);
    setInterval(detectDark, 10000);
    detectDark();

    registerMenus();
    registerValueSync();
    log("ready");
  };

  boot();

  window.onerror = (msg, src, line) => {
    warn("uncaught:", msg, "@", src, line);
    return false;
  };
})();