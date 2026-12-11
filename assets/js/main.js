(() => {
  'use strict';

  /* 1. Wrap Org tables for clean horizontal scrolling */
  document.querySelectorAll('.org-content table').forEach((table) => {
    if (table.parentElement && table.parentElement.classList.contains('table-wrap')) return;
    const wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    table.parentNode.insertBefore(wrap, table);
    wrap.appendChild(table);
  });

  /* 2. Code block headers (language label + copy button) */
  document.querySelectorAll('.org-content .src, .org-content > .highlight').forEach((block) => {
    if (block.querySelector('.code-header')) return;
    const codeEl = block.querySelector('code');
    if (!codeEl) return;

    let lang = '';
    const srcMatch = block.className.match(/src-([a-zA-Z0-9_-]+)/);
    if (srcMatch) {
      lang = srcMatch[1];
    } else if (codeEl.dataset.lang) {
      lang = codeEl.dataset.lang;
    } else {
      const langClass = Array.from(codeEl.classList).find((c) => c.startsWith('language-'));
      if (langClass) lang = langClass.replace('language-', '');
    }

    const header = document.createElement('div');
    header.className = 'code-header';

    const langSpan = document.createElement('span');
    langSpan.className = 'code-header__lang';
    langSpan.textContent = lang || 'text';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'code-copy-btn';
    copyBtn.textContent = 'copy';
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(codeEl.textContent || '');
        copyBtn.textContent = 'copied';
        copyBtn.classList.add('is-copied');
        setTimeout(() => {
          copyBtn.textContent = 'copy';
          copyBtn.classList.remove('is-copied');
        }, 1400);
      } catch {
        copyBtn.textContent = 'failed';
      }
    });

    header.append(langSpan, copyBtn);
    block.prepend(header);
  });

  /* 3. Org Special Blocks: collapsible #+begin_details / #+begin_derivation & numbered math environments */
  const envCounters = {
    definition: 0,
    theorem: 0,
    lemma: 0,
    proposition: 0,
    corollary: 0,
  };
  const envLabels = {
    definition: 'Definition',
    theorem: 'Theorem',
    lemma: 'Lemma',
    proposition: 'Proposition',
    corollary: 'Corollary',
    proof: 'Proof',
    remark: 'Remark',
    note: 'Note',
    warning: 'Warning',
    caution: 'Caution',
    'math-example': 'Example',
  };

  Object.keys(envLabels).forEach((cls) => {
    document.querySelectorAll(`.org-content .${cls}`).forEach((el) => {
      if (el.dataset.envTitle) return;
      const customTitle = el.getAttribute('title') || el.dataset.title;
      if (cls in envCounters) {
        envCounters[cls] += 1;
        const base = `${envLabels[cls]} ${envCounters[cls]}`;
        el.dataset.envTitle = customTitle ? `${base} — ${customTitle}` : base;
      } else {
        el.dataset.envTitle = customTitle ? `${envLabels[cls]} — ${customTitle}` : envLabels[cls];
      }
    });
  });

  document.querySelectorAll('.org-content .details, .org-content .derivation').forEach((el) => {
    const details = document.createElement('details');
    details.className = 'org-fold';
    const summary = document.createElement('summary');
    const customTitle = el.getAttribute('title') || el.dataset.title;
    const isDerivation = el.classList.contains('derivation');
    summary.textContent = customTitle || (isDerivation ? 'Derivation details' : 'Details');

    const body = document.createElement('div');
    body.className = 'org-fold__body';
    while (el.firstChild) body.appendChild(el.firstChild);

    details.append(summary, body);
    el.replaceWith(details);
  });

  /* 4. Native Org Outline Section Folding (.outline-2 / .outline-3 containers) */
  const articleBody = document.getElementById('article-body');
  if (articleBody) {
    const containers = Array.from(articleBody.querySelectorAll('.outline-2, .outline-3'));
    containers.forEach((container) => {
      const heading = container.querySelector(':scope > h2, :scope > h3');
      const body = container.querySelector(':scope > .outline-text-2, :scope > .outline-text-3');
      if (!heading || !body) return;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'outline-fold-btn';
      btn.setAttribute('aria-expanded', 'true');
      btn.setAttribute('aria-label', `Toggle section ${heading.textContent.trim()}`);
      btn.textContent = '▾';
      btn.addEventListener('click', () => {
        const expanded = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', String(!expanded));
        body.classList.toggle('outline-section-hidden', expanded);
      });
      heading.prepend(btn);
    });

    /* Heading permalink anchors (appended after fold labels are built) */
    articleBody.querySelectorAll('h2[id], h3[id], h4[id]').forEach((h) => {
      if (h.querySelector('.heading-anchor')) return;
      const anchor = document.createElement('a');
      anchor.className = 'heading-anchor';
      anchor.href = `#${encodeURIComponent(h.id)}`;
      anchor.setAttribute('aria-label', 'Link to section');
      anchor.textContent = '#';
      h.appendChild(anchor);
    });
  }

  /* 5. TOC Active-Section Scrollspy */
  const tocNav = document.getElementById('toc-nav');
  if (tocNav && articleBody) {
    const tocLinks = Array.from(tocNav.querySelectorAll('a[href^="#"]'));
    const targets = tocLinks
      .map((link) => {
        const id = decodeURIComponent(link.getAttribute('href').slice(1));
        const el = document.getElementById(id);
        return el ? { link, el } : null;
      })
      .filter(Boolean);

    if (targets.length > 0) {
      const setActive = (activeLink) => {
        tocLinks.forEach((l) => l.classList.toggle('is-active', l === activeLink));
      };

      const observer = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((e) => e.isIntersecting)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
          if (visible.length > 0) {
            const match = targets.find((t) => t.el === visible[0].target);
            if (match) setActive(match.link);
          }
        },
        { rootMargin: '-12% 0px -72% 0px', threshold: 0 }
      );
      targets.forEach((t) => observer.observe(t.el));
    }
  }

  /* 6. Wide-screen Marginalia Rail Hoisting */
  const rail = document.getElementById('marginalia-rail');
  const placeMarginalia = () => {
    if (!rail || !articleBody) return;
    const isWide = window.matchMedia('(min-width: 78rem)').matches;
    const inlineNotes = Array.from(articleBody.querySelectorAll('.marginalia, .sidenote'));
    rail.innerHTML = '';

    if (!isWide || inlineNotes.length === 0) {
      inlineNotes.forEach((n) => (n.style.display = ''));
      return;
    }

    const railTop = rail.getBoundingClientRect().top + window.scrollY;
    let lastBottom = 0;

    inlineNotes.forEach((note) => {
      const anchorTop = note.getBoundingClientRect().top + window.scrollY - railTop;
      const clone = document.createElement('div');
      clone.className = 'marginalia-item';
      clone.innerHTML = note.innerHTML;
      const topPos = Math.max(anchorTop, lastBottom + 14);
      clone.style.top = `${topPos}px`;
      rail.appendChild(clone);
      lastBottom = topPos + clone.offsetHeight;
      note.style.display = 'none';
    });
  };
  placeMarginalia();
  window.addEventListener('resize', placeMarginalia, { passive: true });

  /* 7. Archive Topic Filter */
  const filterBtns = Array.from(document.querySelectorAll('[data-filter-tag]'));
  if (filterBtns.length > 0) {
    const rows = Array.from(document.querySelectorAll('.post-row'));
    const yearGroups = Array.from(document.querySelectorAll('[data-year-group]'));
    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const tag = btn.dataset.filterTag;
        filterBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        rows.forEach((row) => {
          const tags = (row.dataset.tags || '').split(',').filter(Boolean);
          const show = tag === 'all' || tags.includes(tag);
          row.classList.toggle('is-hidden', !show);
        });
        yearGroups.forEach((g) => {
          const anyVisible = g.querySelector('.post-row:not(.is-hidden)');
          g.style.display = anyVisible ? '' : 'none';
        });
      });
    });
  }

  /* 8. Emacs/Vim-inspired Keyboard Navigation & Shortcuts Modal */
  const modal = document.getElementById('shortcuts-modal');
  const openBtn = document.getElementById('open-shortcuts');
  const closeBtn = document.getElementById('close-shortcuts');

  const toggleModal = () => {
    if (!modal) return;
    if (modal.open) modal.close();
    else modal.showModal();
  };

  if (openBtn) openBtn.addEventListener('click', toggleModal);
  if (closeBtn && modal) closeBtn.addEventListener('click', () => modal.close());
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.close();
    });
  }

  let pendingPrefix = '';
  let prefixTimer = null;
  const resetPrefix = () => {
    pendingPrefix = '';
    clearTimeout(prefixTimer);
  };

  const jumpSection = (dir) => {
    const hs = Array.from(document.querySelectorAll('#article-body h2, #article-body h3'));
    if (hs.length === 0) return;
    const y = window.scrollY + 84;
    if (dir > 0) {
      const next = hs.find((h) => h.getBoundingClientRect().top + window.scrollY > y + 8);
      if (next) next.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      const prev = hs.reverse().find((h) => h.getBoundingClientRect().top + window.scrollY < y - 16);
      if (prev) prev.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable) return;

    if (e.key === '?') {
      e.preventDefault();
      toggleModal();
      return;
    }

    if (modal && modal.open) return;

    if (pendingPrefix === 'g') {
      resetPrefix();
      if (e.key === 'h') window.location.href = '/';
      else if (e.key === 'p') window.location.href = '/posts/';
      else if (e.key === 't') window.location.href = '/tags/';
      else if (e.key === 'g') window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (e.key === 'g') {
      pendingPrefix = 'g';
      prefixTimer = setTimeout(resetPrefix, 800);
    } else if (e.key === 'G') {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
    } else if (e.key === 'j') {
      window.scrollBy({ top: 140, behavior: 'smooth' });
    } else if (e.key === 'k') {
      window.scrollBy({ top: -140, behavior: 'smooth' });
    } else if (e.key === ']') {
      jumpSection(1);
    } else if (e.key === '[') {
      jumpSection(-1);
    } else if (e.key === 'c') {
      const folds = Array.from(document.querySelectorAll('.org-content details'));
      if (folds.length > 0) {
        const anyClosed = folds.some((d) => !d.open);
        folds.forEach((d) => (d.open = anyClosed));
      }
    }
  });

  /* 9. Color Theme Toggle */
  const themeToggle = document.getElementById('theme-toggle');
  if (themeToggle) {
    const getEffectiveTheme = () => {
      const explicit = document.documentElement.dataset.theme;
      if (explicit === 'light' || explicit === 'dark') return explicit;
      return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    };

    themeToggle.addEventListener('click', () => {
      const next = getEffectiveTheme() === 'light' ? 'dark' : 'light';
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem('theme', next);
      } catch {
        /* ignore storage restrictions */
      }
    });
  }

  /* 10. Reading Progress Bar & Back-to-Top Button */
  const progressEl = document.querySelector('.reading-progress');
  const backToTop = document.getElementById('back-to-top');

  if (backToTop) {
    backToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  if (progressEl || backToTop) {
    let ticking = false;
    const onScroll = () => {
      if (progressEl && articleBody) {
        const rect = articleBody.getBoundingClientRect();
        const total = rect.height - window.innerHeight;
        let ratio = 0;
        if (total > 0) {
          ratio = -rect.top / total;
        } else {
          const docTotal = document.documentElement.scrollHeight - window.innerHeight;
          ratio = docTotal > 0 ? window.scrollY / docTotal : 1;
        }
        const clamped = Math.min(1, Math.max(0, ratio));
        progressEl.style.setProperty('--progress', clamped.toFixed(4));
      }

      if (backToTop) {
        backToTop.classList.toggle('is-visible', window.scrollY > 600);
      }
      ticking = false;
    };

    const requestTick = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(onScroll);
      }
    };

    window.addEventListener('scroll', requestTick, { passive: true });
    window.addEventListener('resize', requestTick, { passive: true });
    onScroll();
  }
})();
