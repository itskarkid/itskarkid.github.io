// Escape untrusted text before it is placed in an HTML template.
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const jsArg = v => esc(JSON.stringify(String(v)));
    let bioMarkdownSource = '';

    // Shared content source: a short introduction for Home and the full About story.
    let bioTexts = { short: '', about: '' };

    // PARSE & RENDER BIO MARKDOWN
    function parseAndRenderBioMarkdown(md) {
      bioMarkdownSource = md;
      let cleanMd = md;

      // 1. Parse Frontmatter
      const fmMatch = md.match(/^---\s*[\r\n]+([\s\S]*?)[\r\n]+---\s*[\r\n]+/);
      if (fmMatch) {
        cleanMd = md.slice(fmMatch[0].length);
        const fmLines = fmMatch[1].split('\n');
        const fm = {};
        fmLines.forEach(line => {
          const parts = line.split(':');
          if (parts.length >= 2) {
            const key = parts[0].trim().toLowerCase();
            const val = parts.slice(1).join(':').trim().replace(/^['"](.*)['"]$/, '$1');
            fm[key] = val;
          }
        });

        if (fm.name) document.getElementById('homeName').textContent = fm.name;
        if (fm.handle) document.getElementById('homeHandle').textContent = fm.handle;
        if (fm.role) document.getElementById('homeRole').textContent = fm.role;
        if (fm.headline) document.getElementById('homeHeadline').textContent = fm.headline;
        if (fm.email) {
          const lbl = document.getElementById('emailDisplayLabel');
          if (lbl) lbl.textContent = fm.email;
        }
        configureLocationTheme(fm);
      }

      // 2. Extract Sections by ##
      const sections = cleanMd.split(/(?=^##\s+)/gm);
      sections.forEach(sec => {
        const trimmed = sec.trim();
        if (!trimmed) return;
        const match = trimmed.match(/^##\s+(.+)$/m);
        if (!match) return;
        const heading = match[1].trim().toLowerCase();
        const content = trimmed.replace(/^##\s+.+$/m, '').trim();

        if (heading === 'short') {
          bioTexts.short = renderMarkdown(content);
        } else if (heading === 'about') {
          bioTexts.about = renderMarkdown(content);
        } else if (heading.includes('clusters')) {
          // Parse dynamic clusters from bio.md
          const clusterLines = content.split('\n').filter(l => l.trim().startsWith('*') || l.trim().startsWith('-'));
          if (clusterLines.length > 0) {
            const clusterGrid = document.getElementById('homeClustersGrid');
            if (clusterGrid) {
              clusterGrid.replaceChildren(...clusterLines.map(line => {
                const cleanLine = line.replace(/^[\*\-]\s+/, '').trim();
                const legacy = cleanLine.match(/^\[\[([^\]]+)\]\]\s*\|\s*([^|]+)\|\s*(.*)$/);
                const body = legacy ? legacy[3] : cleanLine;
                const label = body.match(/^\*\*(.*?)\*\*:?[ \t]*(.*)$/);
                const separator = body.indexOf(':');
                const title = label ? label[1].replace(/:$/, '') : (separator < 0 ? body : body.slice(0, separator)).trim();
                const desc = label ? label[2] : (separator < 0 ? '' : body.slice(separator + 1).trim());
                const card = document.createElement(legacy ? 'button' : 'div');
                card.className = 'cluster-card';
                if (legacy) {
                  card.type = 'button';
                  card.addEventListener('click', () => {
                    const target = resolveNoteLink(legacy[1]);
                    if (target) openNoteInGarden(target.id);
                  });
                  const tag = document.createElement('div');
                  tag.className = 'cluster-tag';
                  tag.textContent = legacy[2].trim();
                  card.append(tag);
                }
                const heading = document.createElement('div');
                heading.className = 'cluster-title';
                heading.textContent = title;
                const description = document.createElement('div');
                description.innerHTML = renderMarkdown(desc);
                const emblem = document.createElement('span');
                emblem.className = 'lrg-card-icon';
                emblem.innerHTML = lrgIcon(lrgTopicIcon(title));
                card.append(emblem, heading, description);
                return card;
              }));
            }
          }
        } else if (heading.includes('now snapshot')) {
          // Parse bullets into 3 items
          const lines = content.split('\n').filter(l => l.trim().startsWith('*') || l.trim().startsWith('-'));
          if (lines.length > 0) {
            const grid = document.getElementById('homeNowGrid');
            if (grid) {
              grid.innerHTML = lines.map(l => {
                const raw = l.replace(/^[\*\-]\s+/, '').trim();
                const boldMatch = raw.match(/^\*\*(.*?)\*\*:?\s*(.*)$/);
                const title = boldMatch ? boldMatch[1].replace(/:$/, '') : 'Focus';
                const desc = boldMatch ? boldMatch[2] : raw;
                return `
                  <div class="now-subitem">
                    <span class="lrg-card-icon">${lrgIcon(lrgTopicIcon(title))}</span>
                    <div class="now-subitem-title">${esc(title)}</div>
                    <p>${parseWikilinks(desc)}</p>
                  </div>
                `;
              }).join('');
            }
          }
        }
      });

      const intro = document.getElementById('bioTextContainer');
      const biography = document.getElementById('aboutTextContainer');
      if (intro) intro.innerHTML = bioTexts.short || '<p>Introduction unavailable.</p>';
      if (biography) biography.innerHTML = bioTexts.about || '<p>Biography unavailable.</p>';
      setupHoverTooltips();
    }

    async function fetchBioMarkdown() {
      try {
        const res = await fetch('./bio.md');
        if (!res.ok) throw new Error(`bio.md: HTTP ${res.status}`);
        parseAndRenderBioMarkdown(await res.text());
      } catch (err) {
        console.error('Unable to load bio.md', err);
        const intro = document.getElementById('bioTextContainer');
        const biography = document.getElementById('aboutTextContainer');
        if (intro) intro.textContent = 'Introduction unavailable.';
        if (biography) biography.textContent = 'Biography unavailable.';
      }
    }

    // Clipboard Copy Helper for Email
    function copyEmailToClipboard(e) {
      if (e) e.preventDefault();
      const email = 'itskarkid@gmail.com';
      
      const tempInput = document.createElement('input');
      tempInput.style.position = 'absolute';
      tempInput.style.left = '-9999px';
      tempInput.value = email;
      document.body.appendChild(tempInput);
      tempInput.select();
      
      try {
        document.execCommand('copy');
      } catch (err) {
        console.error('Copy fallback failed', err);
      }
      document.body.removeChild(tempInput);

      const toast = document.getElementById('copyToast');
      const toastMsg = document.getElementById('toastMessage');
      if (toast && toastMsg) {
        toastMsg.textContent = `Copied ${email} to clipboard!`;
        toast.style.opacity = '1';
        toast.style.transform = 'translateX(-50%) translateY(0)';
        setTimeout(() => {
          toast.style.opacity = '0';
          toast.style.transform = 'translateX(-50%) translateY(20px)';
        }, 2200);
      }
    }

    function extractNoteSummary(markdown, maxLen = 155) {
      const cleaned = String(markdown || '')
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/!\[\[[^\]]+\]\]/g, ' ')
        .replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, '$2')
        .replace(/\[\[([^\]]+)\]\]/g, '$1')
        .replace(/^#{1,6}\s+.*$/gm, ' ')
        .replace(/^\s*>\s*\[![^\]]+\][^\n]*$/gm, ' ')
        .replace(/^\s*>\s?/gm, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/[*_`~]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (cleaned.length <= maxLen) return cleaned;
      return `${cleaned.slice(0, maxLen).replace(/\s+\S*$/, '').trim()}…`;
    }

    const vault = {};

    async function fetchAllGardenNotes() {
      try {
        const response = await fetch('./notes_index.json');
        if (!response.ok) throw new Error(`Note index: HTTP ${response.status}`);
        const filenames = await response.json();
        if (!Array.isArray(filenames) || !filenames.every(filename => typeof filename === 'string')) {
          throw new Error('Note index must be an array of paths');
        }
        for (const filename of filenames) {
          try {
            const res = await fetch(`./notes/${filename}`);
            if (!res.ok) throw new Error(`${filename}: HTTP ${res.status}`);
            const raw = await res.text();
            const frontmatter = raw.match(/^---\s*[\r\n]+([\s\S]*?)[\r\n]+---\s*[\r\n]+/);
            const parsedMetadata = frontmatter ? jsyaml.load(frontmatter[1], { schema: jsyaml.JSON_SCHEMA }) : {};
            const metadata = Object.fromEntries(Object.entries(parsedMetadata || {}).map(([key, value]) => [key.toLowerCase(), value]));
            if (metadata.publish === false || metadata.publish === 'false') continue;
            const content = (frontmatter ? raw.slice(frontmatter[0].length) : raw).trim();
            const id = filename.replace(/\.md$/i, '').toLowerCase();
            vault[id] = {
              id,
              fileName: filename.split('/').pop(),
              title: metadata.title || filename.replace(/\.md$/i, ''),
              folder: metadata.folder || filename.split('/').slice(0, -1).join('/') || 'general',
              stage: metadata.stage || 'budding',
              confidence: metadata.confidence || 'Unspecified',
              featured: Boolean(metadata.featured),
              lastTended: metadata.lasttended || metadata.updated || '',
              tags: Array.isArray(metadata.tags) ? metadata.tags : (metadata.tags ? [metadata.tags] : []),
              summary: metadata.summary || extractNoteSummary(content),
              content
            };
          } catch (err) {
            console.error('Unable to load note', filename, err);
          }
        }
      } catch (err) {
        console.error('Unable to load note index', err);
      }
      activeNoteId = Object.keys(vault)[0] || null;
      renderHomeWriting();
      renderSidebarNotes();
      gardenNotesReady = true;
      if (!activeNoteId) document.getElementById('noteTitle').textContent = 'No notes available';
      restorePageFromUrl();
    }

    function formatFolderLabel(folder) {
      const special = { 'responsible-ai': 'Responsible AI', 'software-engineering': 'Software engineering', 'thinking': 'Thinking' };
      const key = String(folder || 'general').toLowerCase();
      if (special[key]) return special[key];
      return key.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    }

    let homeWritingTopic = 'all';

    function setHomeWritingTopic(topic) {
      homeWritingTopic = topic || 'all';
      renderHomeWriting();
    }

    function renderHomeWriting() {
      const grid = document.getElementById('homeWritingGrid');
      const filterBar = document.getElementById('homeWritingFilters');
      if (!grid) return;
      const all = Object.values(vault);
      if (!all.length) return;
      const stageRank = { evergreen: 3, budding: 2, seedling: 1 };
      const sortNotes = list => [...list].sort((a, b) =>
        (Number(b.featured) - Number(a.featured)) ||
        ((stageRank[b.stage] || 0) - (stageRank[a.stage] || 0)) ||
        String(b.lastTended || '').localeCompare(String(a.lastTended || '')) ||
        a.title.localeCompare(b.title)
      );

      // Group notes by topic folder so every topic is represented and filterable
      const byFolder = new Map();
      for (const note of sortNotes(all)) {
        const key = note.folder || 'general';
        if (!byFolder.has(key)) byFolder.set(key, []);
        byFolder.get(key).push(note);
      }
      const topicOrder = [...byFolder.keys()].sort((a, b) => {
        const topA = byFolder.get(a)[0];
        const topB = byFolder.get(b)[0];
        return String(topB.lastTended || '').localeCompare(String(topA.lastTended || '')) || a.localeCompare(b);
      });

      if (homeWritingTopic !== 'all' && !byFolder.has(homeWritingTopic)) homeWritingTopic = 'all';

      if (filterBar) {
        const pills = [{ id: 'all', label: 'All topics', count: all.length }]
          .concat(topicOrder.map(folder => ({
            id: folder,
            label: formatFolderLabel(folder),
            count: byFolder.get(folder).length
          })));
        filterBar.replaceChildren(...pills.map(p => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `home-topic-pill${homeWritingTopic === p.id ? ' active' : ''}`;
          btn.setAttribute('aria-pressed', String(homeWritingTopic === p.id));
          btn.onclick = () => setHomeWritingTopic(p.id);
          const countEl = document.createElement('span');
          countEl.className = 'home-topic-count';
          countEl.textContent = String(p.count);
          btn.append(document.createTextNode(`${p.label} `), countEl);
          return btn;
        }));
      }

      let selected = [];
      if (homeWritingTopic === 'all') {
        // Round-robin across topics first so every topic appears in Suggested reading
        const limit = 6;
        const queues = topicOrder.map(f => [...byFolder.get(f)]);
        let progressed = true;
        while (selected.length < limit && progressed) {
          progressed = false;
          for (const q of queues) {
            if (selected.length >= limit) break;
            if (q.length) {
              selected.push(q.shift());
              progressed = true;
            }
          }
        }
      } else {
        selected = byFolder.get(homeWritingTopic) || [];
      }

      grid.replaceChildren(...selected.map(note => {
        const card = document.createElement('a');
        card.className = 'home-writing-card';
        card.href = `?note=${encodeURIComponent(note.id)}`;
        card.addEventListener('click', e => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          openNoteInGarden(note.id);
        });
        const topic = document.createElement('span');
        topic.className = 'home-writing-topic';
        const stageLabel = note.stage ? note.stage.charAt(0).toUpperCase() + note.stage.slice(1) : 'Note';
        topic.textContent = `${formatFolderLabel(note.folder)} · ${stageLabel}`;
        const heading = document.createElement('h3');
        heading.textContent = note.title;
        const desc = document.createElement('p');
        desc.textContent = note.summary;
        const cta = document.createElement('span');
        cta.className = 'home-writing-read';
        cta.innerHTML = 'Read article <span aria-hidden="true">↗</span>';
        card.append(topic, heading, desc, cta);
        return card;
      }));
    }

    // State
    let activeNoteId = null;
    let gardenNotesReady = false;
    const siteTitle = document.title;
    let currentStageFilter = 'all';
    let gardenMode = 'index';
    let gardenTopicFilter = 'all';
    let gardenTagFilter = '';
    let isRawMd = false;
    let isNowRawMd = false;
    let articleTocHeadings = [];

    let nowMarkdownSource = '';

    function writePageUrl(viewName, { replace = false } = {}) {
      const url = new URL(window.location.href);
      ['note', 'view', 'topic', 'stage', 'tag', 'q'].forEach(k => url.searchParams.delete(k));
      url.hash = '';
      if (viewName === 'garden' && gardenMode === 'reader' && activeNoteId) {
        url.searchParams.set('note', activeNoteId);
      } else if (viewName === 'garden') {
        url.searchParams.set('view', 'garden');
        if (gardenTopicFilter && gardenTopicFilter !== 'all') url.searchParams.set('topic', gardenTopicFilter);
        if (currentStageFilter && currentStageFilter !== 'all') url.searchParams.set('stage', currentStageFilter);
        if (gardenTagFilter) url.searchParams.set('tag', gardenTagFilter);
        const q = (document.getElementById('sidebarSearch')?.value || '').trim();
        if (q) url.searchParams.set('q', q);
      } else if (viewName !== 'home') {
        url.searchParams.set('view', viewName);
      }
      if (url.href !== window.location.href) {
        window.history[replace ? 'replaceState' : 'pushState'](null, '', url.href);
      }
    }

    function restorePageFromUrl() {
      if (!gardenNotesReady) return;
      const url = new URL(window.location.href);
      const noteId = url.searchParams.get('note');
      const topicParam = (url.searchParams.get('topic') || '').trim().toLowerCase();
      const stageParam = (url.searchParams.get('stage') || '').trim().toLowerCase();
      const tagParam = (url.searchParams.get('tag') || '').trim().replace(/^#/, '');
      const qParam = (url.searchParams.get('q') || '').trim();
      let viewName = url.searchParams.get('view');
      let mode = 'index';
      if (noteId) {
        if (Object.prototype.hasOwnProperty.call(vault, noteId)) {
          activeNoteId = noteId;
          viewName = 'garden';
          mode = 'reader';
        } else {
          url.searchParams.delete('note');
          url.searchParams.delete('view');
          window.history.replaceState(null, '', url.href);
          viewName = 'home';
        }
      } else if (viewName === 'garden' || topicParam || stageParam || tagParam || qParam) {
        viewName = 'garden';
        mode = 'index';
        gardenTopicFilter = topicParam || 'all';
        currentStageFilter = ['seedling', 'budding', 'evergreen'].includes(stageParam) ? stageParam : 'all';
        gardenTagFilter = tagParam;
        const searchEl = document.getElementById('sidebarSearch');
        if (searchEl) searchEl.value = qParam;
        document.querySelectorAll('#f-all, #f-seedling, #f-budding, #f-evergreen').forEach(b => b.classList.remove('active'));
        document.getElementById(`f-${currentStageFilter}`)?.classList.add('active');
      }
      switchView(['garden', 'now', 'about'].includes(viewName) ? viewName : 'home', false, { mode });
    }

    window.addEventListener('popstate', restorePageFromUrl);


    // Consistent line icon system, shared by dynamic bio and /now cards.
    const lrgIcons = {
      network: '<circle cx="5" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="12" cy="19" r="2"/><path d="M7 5h10M6 7l5 10M18 7l-5 10"/>',
      eye: '<path d="M2 12c5-8 15-8 20 0-5 8-15 8-20 0Z"/><circle cx="12" cy="12" r="3"/>',
      cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4"/><rect x="10" y="10" width="4" height="4"/>',
      leaf: '<path d="M12 21v-8M12 16C5 16 3 11 4 6c5 0 8 4 8 10ZM12 13c0-6 3-9 8-9 0 6-2 9-8 9Z"/>',
      shield: '<path d="M12 2 20 5v6c0 5-4 8-8 11-4-3-8-6-8-11V5Z"/><path d="m9 12 2 2 4-4"/>',
      book: '<path d="M12 5C9 3 6 3 3 4v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1ZM12 5v15"/>'
    };
    function lrgIcon(kind) {
      return '<svg class="lrg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (lrgIcons[kind] || lrgIcons.leaf) + '</svg>';
    }
    function lrgTopicIcon(title) {
      const name = String(title).toLowerCase();
      if (/boundar|reading/.test(name)) return 'book';
      if (/bridge|architectur/.test(name)) return 'cpu';
      if (/laboratory|experiment|perception|vision|sensing/.test(name)) return 'eye';
      if (/autonomous|multi-agent|coordination|focus/.test(name)) return 'network';
      if (/trust|reliab|explain|privacy/.test(name)) return 'shield';
      if (/robot|building|scanning|engineering/.test(name)) return 'cpu';
      return 'leaf';
    }

    // NOW MARKDOWN EDITORIAL PARSER & RENDERER
    function parseAndRenderNowMarkdown(md) {
      nowMarkdownSource = md;
      const cardsContainer = document.getElementById('nowCardsContainer');
      const statusStrip = document.getElementById('nowStatusStrip');
      const headerTitle = document.getElementById('nowHeaderTitle');
      const headerDesc = document.getElementById('nowHeaderDesc');
      const metaTag = document.getElementById('nowMetaTag');

      if (!cardsContainer) return;

      // 1. Parse Frontmatter if present
      let cleanMd = md;
      const fm = {};
      const frontmatterMatch = md.match(/^---\s*[\r\n]+([\s\S]*?)[\r\n]+---\s*[\r\n]+/);
      if (frontmatterMatch) {
        cleanMd = md.slice(frontmatterMatch[0].length);
        frontmatterMatch[1].split('\n').forEach(line => {
          const idx = line.indexOf(':');
          if (idx > 0) {
            fm[line.slice(0, idx).trim().toLowerCase()] = line.slice(idx + 1).trim();
          }
        });
        if (fm.title && headerTitle) headerTitle.textContent = fm.title;
        if (fm.subtitle && headerDesc) headerDesc.textContent = fm.subtitle;
        if (metaTag) {
          const parts = ['NOW'];
          if (fm.updated) parts.push(`Updated ${fm.updated}`);
          if (fm.location) parts.push(fm.location);
          metaTag.textContent = parts.join(' · ');
        }
      }

      if (statusStrip) {
        const statusItems = [
          { label: 'Location', value: fm.location || 'Bristol, UK' },
          { label: 'Programme', value: fm.programme || 'MSc Robotics' },
          { label: 'Working toward', value: fm.direction || 'MSc dissertation & PhD research' }
        ];
        statusStrip.replaceChildren(...statusItems.map(item => {
          const cell = document.createElement('div');
          cell.className = 'now-status-cell';
          const lbl = document.createElement('span');
          lbl.className = 'now-status-label';
          lbl.textContent = item.label;
          const val = document.createElement('span');
          val.className = 'now-status-value';
          val.textContent = item.value;
          cell.append(lbl, val);
          return cell;
        }));
      }

      // 2. Render open, scannable sections directly from now.md (no collapsed accordions)
      const sections = cleanMd.split(/(?=^##\s+)/gm);
      const rendered = [];

      sections.forEach(rawSection => {
        const trimmed = rawSection.trim();
        const headingMatch = trimmed.match(/^##\s+(.+)$/m);
        if (!headingMatch) return;
        const sectionTitle = headingMatch[1].trim();
        const bodyContent = trimmed.replace(/^##\s+.+$/m, '').trim();
        const isScopeNote = /scope|boundary|setting aside|not focusing/i.test(sectionTitle);

        const sectionEl = document.createElement('section');
        sectionEl.className = isScopeNote ? 'now-editorial-section now-scope-note' : 'now-editorial-section';

        const head = document.createElement('div');
        head.className = 'now-section-head';
        if (!isScopeNote) {
          const iconWrap = document.createElement('span');
          iconWrap.className = 'now-section-icon';
          iconWrap.setAttribute('aria-hidden', 'true');
          iconWrap.innerHTML = lrgIcon(lrgTopicIcon(sectionTitle));
          head.append(iconWrap);
        }
        const h2 = document.createElement('h2');
        h2.className = 'now-section-title';
        h2.textContent = sectionTitle;
        head.append(h2);
        sectionEl.append(head);

        // If section is a clean list of **Title:** Description items (3+), display as open 2-column lab cards
        const nonEmptyLines = bodyContent.split('\n').map(l => l.trim()).filter(Boolean);
        const labeledCards = nonEmptyLines.map(line => line.match(/^[-*]\s+\*\*([^*]+?)(?::)?\*\*:?\s*(.+)$/));
        const isCardGrid = !isScopeNote && nonEmptyLines.length >= 3 && labeledCards.every(Boolean);

        if (isCardGrid) {
          const grid = document.createElement('div');
          grid.className = 'now-lab-grid';
          labeledCards.forEach((match, idx) => {
            const card = document.createElement('article');
            const isOddLast = labeledCards.length % 2 === 1 && idx === labeledCards.length - 1;
            card.className = isOddLast ? 'now-lab-card is-wide' : 'now-lab-card';
            const titleEl = document.createElement('h3');
            titleEl.className = 'now-lab-card-title';
            titleEl.textContent = match[1].trim();
            const descEl = document.createElement('p');
            descEl.className = 'now-lab-card-desc';
            descEl.innerHTML = parseWikilinks(match[2].trim());
            card.append(titleEl, descEl);
            grid.append(card);
          });
          sectionEl.append(grid);
        } else {
          const body = document.createElement('div');
          body.className = 'now-editorial-body';
          body.innerHTML = renderMarkdown(bodyContent);
          sectionEl.append(body);
        }

        rendered.push(sectionEl);
      });

      cardsContainer.replaceChildren(...rendered);
      setupHoverTooltips();
    }

    // Toggle raw / editorial view for Now page
    function toggleNowRawView() {
      isNowRawMd = !isNowRawMd;
      const rawBox = document.getElementById('nowRawBox');
      const cardsBox = document.getElementById('nowCardsContainer');
      const stripBox = document.getElementById('nowStatusStrip');
      const label = document.getElementById('nowRawToggleLabel');

      if (isNowRawMd) {
        rawBox.style.display = 'block';
        cardsBox.style.setProperty('display', 'none', 'important');
        if (stripBox) stripBox.style.display = 'none';
        label.textContent = 'View formatted page';
        rawBox.textContent = nowMarkdownSource;
      } else {
        rawBox.style.display = 'none';
        cardsBox.style.removeProperty('display');
        if (stripBox) stripBox.style.removeProperty('display');
        label.textContent = 'View raw .md';
      }
    }

    async function fetchNowMarkdown() {
      try {
        const res = await fetch('./now.md');
        if (!res.ok) throw new Error(`now.md: HTTP ${res.status}`);
        parseAndRenderNowMarkdown(await res.text());
      } catch (err) {
        console.error('Unable to load now.md', err);
        document.getElementById('nowCardsContainer').textContent = 'Now unavailable.';
      }
    }

    // BARNABY: public-only, deterministic navigation assistant.
    // The published-note index is the sole source for note names and links.
    let barnabyPreviousFocus = null;
    function toggleTeddyChat() {
      const drawer = document.getElementById('teddyChatDrawer');
      const button = document.getElementById('teddyBtn');
      const opened = drawer.classList.toggle('open');
      drawer.setAttribute('aria-hidden', String(!opened));
      button.setAttribute('aria-expanded', String(opened));
      if (opened) {
        barnabyPreviousFocus = document.activeElement;
        dismissTeddyHint();
        document.getElementById('teddyInput').focus();
      } else {
        (barnabyPreviousFocus?.isConnected ? barnabyPreviousFocus : button).focus();
      }
    }

    function dismissTeddyHint(e) {
      if (e) e.stopPropagation();
      const hint = document.getElementById('teddyHint');
      if (hint) hint.style.display = 'none';
    }

    function askTeddyPrompt(question) {
      document.getElementById('teddyInput').value = question;
      sendTeddyMessage();
    }

    function barnabyBubble(role, text) {
      const bubble = document.createElement('div');
      bubble.className = `teddy-msg ${role}`;
      bubble.textContent = text;
      document.getElementById('teddyMessagesList').appendChild(bubble);
      return bubble;
    }

    function barnabyAction(parent, label, action) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'teddy-answer-action';
      button.textContent = label;
      button.addEventListener('click', () => {
        const drawer = document.getElementById('teddyChatDrawer');
        if (drawer.classList.contains('open')) toggleTeddyChat();
        action();
      });
      parent.appendChild(button);
    }

    function sendTeddyMessage() {
      const input = document.getElementById('teddyInput');
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      barnabyBubble('user', text);
      const lower = text.toLowerCase();
      const published = Object.values(vault).sort((a, b) => a.title.localeCompare(b.title));
      let answer = '';
      let actions = [];
      if (/private knowledge|my knowledge|sign in|login|log in|knowledge workspace/.test(lower)) {
        if (window.KnowledgeIntegration?.isConnected()) {
          answer = 'Your Google account is authorised. Open Knowledge to browse your folders and notes.';
          actions = [['Open Knowledge', () => switchView('knowledge')], ['Disconnect', () => window.KnowledgeIntegration.signOut()]];
        } else {
          answer = 'Knowledge lives in Google Drive. Google will ask for read-only Drive access; the Garden only browses your Knowledge folder and never publishes its files.';
          actions = [['Continue with Google', () => window.KnowledgeIntegration.login()]];
        }
      } else if (/seedling|budding|evergreen|growth|matur/.test(lower)) {
        answer = 'Seedling is an early idea, Budding is developing writing, and Evergreen is a more established note. These labels describe the maturity of published writing, not academic achievement.';
        actions = [['Browse notes', () => switchView('garden')]];
      } else if (/second thought|privacy|masking|personal information/.test(lower)) {
        const note = published.find(n => n.title.toLowerCase().includes('second thought'));
        answer = note ? `${note.title} explores human-controlled privacy and context-preserving masking in prompts to LLMs.` : 'I cannot find a published note on that topic in the current public index.';
        if (note) actions = [[`Read ${note.title}`, () => openNoteInGarden(note.id)]];
      } else if (/human singularity|singularity|creativity|discovery/.test(lower)) {
        const note = published.find(n => n.title.toLowerCase().includes('human singularity'));
        answer = note ? `${note.title} considers critical thinking and the value of discovery in a world increasingly shaped by AI.` : 'That note is not currently in the public Garden index.';
        if (note) actions = [[`Read ${note.title}`, () => openNoteInGarden(note.id)]];
      } else if (/notes|articles|garden|published|writing|read/.test(lower)) {
        answer = published.length ? `There ${published.length === 1 ? 'is' : 'are'} ${published.length} published ${published.length === 1 ? 'note' : 'notes'} in the Garden. Choose one below.` : 'The public Garden index has not loaded any notes yet.';
        actions = published.slice(0, 8).map(note => [note.title, () => openNoteInGarden(note.id)]);
        if (published.length > 8) actions.push(['Browse all published notes', () => switchView('garden')]);
      } else if (/now|current|doing|lab|experiment|project/.test(lower)) {
        answer = 'The Now page describes current MSc Robotics learning, laboratory experiments and developing research questions. It should not be read as a list of completed research results.';
        actions = [['Open /now', () => switchView('now')]];
      } else if (/robot|reinforcement|multi.agent|aoi|perception|research|bristol|learning/.test(lower)) {
        answer = 'Dheeraj is studying MSc Robotics at the University of Bristol. His developing interests include multi-agent autonomy, reinforcement learning, perception and the reliability of shared information.';
        actions = [['Current work', () => switchView('now')]];
      } else if (/about|bio|software|c\+\+|career|background|arden/.test(lower)) {
        answer = 'Dheeraj brings over a decade of C++ software engineering and computational geometry experience to his present robotics studies. The biography explains this transition.';
        actions = [['Read biography', () => switchView('about')]];
      } else {
        const titleMatch = published.find(n => lower.includes(n.title.toLowerCase()));
        if (titleMatch) {
          answer = `I found the public note “${titleMatch.title}”.`;
          actions = [[`Read ${titleMatch.title}`, () => openNoteInGarden(titleMatch.id)]];
        } else {
          answer = 'I am a scripted Garden guide, not a live AI assistant. I can help you find published notes or explore Dheeraj’s biography, robotics interests and current work.';
          actions = [['Browse published notes', () => switchView('garden')], ['Read /now', () => switchView('now')]];
        }
      }
      const bubble = barnabyBubble('companion', answer);
      if (actions.length) {
        const row = document.createElement('div');
        row.className = 'teddy-answer-actions';
        actions.forEach(([label, action]) => barnabyAction(row, label, action));
        bubble.appendChild(row);
      }
      const list = document.getElementById('teddyMessagesList');
      list.scrollTop = list.scrollHeight;
    }

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && document.getElementById('teddyChatDrawer').classList.contains('open')) {
        event.preventDefault();
        toggleTeddyChat();
      }
    });

    const themeLocation = {
      name: '',
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      hemisphere: 'northern'
    };

    function configureLocationTheme(metadata) {
      themeLocation.name = metadata.location || '';
      if (metadata.timezone) {
        try {
          new Intl.DateTimeFormat('en-GB', { timeZone: metadata.timezone });
          themeLocation.timeZone = metadata.timezone;
        } catch (err) {
          console.warn('Invalid bio timezone; keeping the current timezone.', err);
        }
      }
      if (metadata.hemisphere === 'northern' || metadata.hemisphere === 'southern') {
        themeLocation.hemisphere = metadata.hemisphere;
      }
      refreshLocationTheme();
    }

    function getLocationTime(date = new Date()) {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: themeLocation.timeZone,
        month: 'numeric',
        hour: 'numeric',
        hourCycle: 'h23'
      }).formatToParts(date);
      return {
        month: Number(parts.find(part => part.type === 'month').value) - 1,
        hour: Number(parts.find(part => part.type === 'hour').value)
      };
    }

    function getSeason(date = new Date()) {
      let month = getLocationTime(date).month;
      if (themeLocation.hemisphere === 'southern') month = (month + 6) % 12;
      if (month >= 2 && month <= 4) return 'spring';
      if (month >= 5 && month <= 7) return 'summer';
      if (month >= 8 && month <= 10) return 'autumn';
      return 'winter';
    }

    function getZoneState(date = new Date()) {
      const debug = new URLSearchParams(window.location.search).get('debug') === '1';
      const preview = document.getElementById('zonePreview').value;
      if (debug && ['Day', 'Night', 'Sleeping'].includes(preview)) return preview;
      const hour = getLocationTime(date).hour;
      if (hour >= 22 || hour < 6) return 'Sleeping';
      return hour < 18 ? 'Day' : 'Night';
    }

    const THEME_STORAGE_KEY = 'garden.theme';
    let themeOverride = (() => {
      const q = new URLSearchParams(window.location.search).get('theme');
      if (q === 'light' || q === 'dark') return q;
      try {
        const saved = localStorage.getItem(THEME_STORAGE_KEY);
        return saved === 'light' || saved === 'dark' ? saved : null;
      } catch (_) {
        return null;
      }
    })();

    function getDefaultTheme() {
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
      return 'light';
    }

    function toggleTheme() {
      const theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      themeOverride = theme;
      try { localStorage.setItem(THEME_STORAGE_KEY, theme); } catch (_) {}
      refreshLocationTheme();
    }

    function updatePortraitState(date = new Date()) {
      const debug = new URLSearchParams(window.location.search).get('debug') === '1';
      const state = getZoneState(date);
      const sleeping = debug && state === 'Sleeping';
      const activeTheme = document.documentElement.getAttribute('data-theme') || getDefaultTheme();
      const portrait = document.getElementById('avatarSvgFallback');
      const frame = portrait.closest('.profile-avatar-frame');
      frame.setAttribute('data-theme', activeTheme);
      frame.setAttribute('data-season', document.documentElement.getAttribute('data-season'));
      portrait.setAttribute('data-zone', activeTheme === 'dark' ? 'night' : 'day');
      portrait.setAttribute('data-sleeping', String(sleeping));
      portrait.setAttribute('aria-label', sleeping
        ? 'Dheeraj Karki is sleeping; window closed until 06:00 local time'
        : 'Seasonal portrait of Dheeraj Karki');
    }

    function applyDayNight(date = new Date()) {
      const theme = themeOverride ?? getDefaultTheme(date);
      const html = document.documentElement;
      html.setAttribute('data-theme', theme);
      html.classList.toggle('dark', theme === 'dark');
      const toggle = document.getElementById('themeToggle');
      toggle.setAttribute('aria-pressed', String(theme === 'light'));
      toggle.title = theme === 'light' ? 'Turn off the light' : 'Turn on the light';
      updateThemeLabel(date);
      updatePortraitState(date);
    }

    function setPortraitMode(mode, isFallback = false) {
      const frame = document.getElementById('profileAvatarFrame');
      const btn = document.getElementById('portraitModeToggle');
      if (!frame) return;
      const next = mode === 'illustrated' ? 'illustrated' : 'photo';
      frame.setAttribute('data-portrait-mode', next);
      if (btn) {
        if (isFallback) {
          btn.hidden = true;
        } else {
          btn.hidden = false;
          const isIllus = next === 'illustrated';
          btn.textContent = isIllus ? 'Photo' : 'Season SVG';
          btn.title = isIllus ? 'Switch back to portrait photo' : 'Preview seasonal illustration';
          btn.setAttribute('aria-label', btn.title);
          btn.setAttribute('aria-pressed', String(isIllus));
        }
      }
    }

    function togglePortraitMode() {
      const frame = document.getElementById('profileAvatarFrame');
      if (!frame) return;
      const current = frame.getAttribute('data-portrait-mode') || 'photo';
      setPortraitMode(current === 'photo' ? 'illustrated' : 'photo');
    }

    function applySeason() {
      const params = new URLSearchParams(window.location.search);
      const urlSeason = params.get('season');
      const validSeasons = ['spring', 'summer', 'autumn', 'winter', 'monsoon'];
      const preview = document.getElementById('seasonPreview').value;
      const season = preview !== 'auto'
        ? preview
        : (validSeasons.includes(urlSeason) ? urlSeason : getSeason());
      document.documentElement.setAttribute('data-season', season);
      const names = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter', monsoon: 'Monsoon' };
      const icons = {
        spring: '<path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/>',
        summer: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
        autumn: '<path class="season-leaf" d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
        winter: '<line x1="2" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="22"/><path d="m20 16-4-4 4-4"/><path d="m4 8 4 4-4 4"/><path d="m16 4-4 4-4-4"/><path d="m8 20 4-4 4 4"/>',
        monsoon: '<path d="M5 12a7 7 0 0 1 14 0Z"/><path d="M12 12v6q0 3 3 1"/><path d="M5 17l-1 2M9 17l-1 2M19 17l-1 2"/>'
      };
      document.getElementById('seasonIcon').innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${icons[season]}</svg>`;
      const homeIcon = document.getElementById('homeSeasonIcon');
      const homeText = document.getElementById('homeSeasonText');
      if (homeIcon) homeIcon.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${icons[season]}</svg>`;
      if (homeText) homeText.textContent = `${names[season]} · ${themeLocation.name || 'Bristol'}`;
      document.getElementById('companionSeason').textContent = names[season];
      document.getElementById('teddyBtn').title = `Chat with Barnaby (${names[season]})`;
      applyDayNight();
    }

    function refreshLocationTheme() {
      applySeason();
      drawGraph();
      if (document.getElementById('mobileDrawerGraphView').style.display === 'block') initMobileGraph();
    }

    function previewSeason() {
      refreshLocationTheme();
    }

    function updateThemeLabel(date = new Date()) {
      const state = getZoneState(date);
      const season = document.documentElement.getAttribute('data-season');
      document.getElementById('themeLabel').textContent = state;
      const status = document.getElementById('zoneStatus');
      const debugPreview = new URLSearchParams(window.location.search).get('debug') === '1'
        && document.getElementById('zonePreview').value !== 'auto';
      status.title = `${debugPreview ? 'Debug preview: ' : ''}${state}${themeLocation.name ? ' in ' + themeLocation.name : ''} (${themeLocation.timeZone}, ${season})`;
      status.setAttribute('aria-label', status.title);
    }

    function addSeasonalAccessories() {
      const artwork = `
        <circle cx="28" cy="31" r="12.5" stroke="currentColor" stroke-width="5"/>
        <circle cx="72" cy="31" r="12.5" stroke="currentColor" stroke-width="5"/>
        <ellipse cx="50" cy="57" rx="30" ry="26" fill="var(--card)" stroke="currentColor" stroke-width="5"/>
        <ellipse cx="50" cy="65" rx="12.5" ry="9.5" stroke="currentColor" stroke-width="3.8"/>
        <circle cx="38" cy="50" r="3.6" fill="currentColor"/>
        <circle cx="62" cy="50" r="3.6" fill="currentColor"/>
        <path d="M46 62h8M50 62v5m-5 2q5 4 10 0" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>
        <g class="season-accessory spring" stroke="var(--season-detail)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" fill="none">
          <path d="M50 31V18"/>
          <path d="M50 22Q39 20 39 11Q49 12 50 22Z"/>
          <path d="M50 20Q61 18 61 10Q51 11 50 20Z"/>
        </g>
        <g class="season-accessory summer" stroke="var(--season-detail)" stroke-width="3.4" stroke-linecap="round" fill="none">
          <circle cx="82" cy="16" r="4.5"/>
          <path d="M82 6v2.5M82 23.5V26M72 16h2.5M89.5 16H92M75 9l1.8 1.8M87.2 21.2L89 23"/>
        </g>
        <g class="season-accessory autumn" stroke="var(--season-detail)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="none">
          <path d="M77 25c9-2 13-8 13-15-7 0-13 4-15 13"/>
          <path d="M73 27l9-9"/>
        </g>
        <g class="season-accessory winter" stroke="var(--season-detail)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none">
          <path d="M29 77q21 9 42 0"/>
          <path d="M60 80l3 10"/>
          <path d="M83 10v10M78 15h10" stroke-width="3"/>
        </g>
        <g class="season-accessory monsoon" stroke="var(--season-detail)" stroke-width="3.4" stroke-linecap="round" fill="none">
          <path d="M76 9l-3 7M86 12l-3 7M66 10l-2 5"/>
        </g>`;
      document.querySelectorAll('#teddyBtn svg, .teddy-mini-avatar svg').forEach(avatar => {
        avatar.setAttribute('viewBox', '0 0 100 100');
        avatar.innerHTML = artwork;
      });
    }

    (function initTheme() {
      addSeasonalAccessories();
      document.getElementById('seasonPreview').value = 'auto';
      document.getElementById('zonePreview').value = 'auto';
      document.querySelector('.season-preview').hidden = new URLSearchParams(window.location.search).get('debug') !== '1';
      applySeason();
    })();

    window.addEventListener('focus', refreshLocationTheme);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) refreshLocationTheme();
    });
    window.setInterval(refreshLocationTheme, 60000);

    // 3. VIEW SWITCHER
    function setGardenMode(mode) {
      gardenMode = mode === 'reader' ? 'reader' : 'index';
      const garden = document.getElementById('view-garden');
      if (garden) garden.setAttribute('data-garden-mode', gardenMode);
    }

    function showGardenIndex(updateUrl = true) {
      const garden = document.getElementById('view-garden');
      if (garden?.classList.contains('reading-focus')) setGardenReadingFocus(false);
      setGardenMode('index');
      if (!garden?.classList.contains('active')) {
        switchView('garden', updateUrl, { mode: 'index' });
        return;
      }
      renderGardenIndex();
      document.title = 'Digital Garden | Dheeraj Karki';
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (updateUrl) writePageUrl('garden');
    }

    function switchView(viewName, updateUrl = true, opts = {}) {
      if (viewName === 'knowledge' && !window.KnowledgeIntegration?.isConnected()) { window.KnowledgeIntegration?.login(); return; }
      document.documentElement.removeAttribute('data-boot-view');
      document.documentElement.removeAttribute('data-boot-garden-mode');
      document.querySelectorAll('.view-container').forEach(el => el.classList.remove('active'));
      document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));

      const target = document.getElementById(`view-${viewName}`);
      const btn = document.getElementById(`tab-${viewName}`);
      if (target) target.classList.add('active');
      if (btn) btn.classList.add('active');

      if (viewName === 'garden') {
        const nextMode = opts.mode || 'index';
        setGardenMode(nextMode);
        renderGardenIndex();
        if (nextMode === 'reader' && activeNoteId && vault[activeNoteId]) {
          loadGardenNote(activeNoteId, false);
          setTimeout(initGraph, 60);
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } else if (viewName === 'knowledge') {
        window.KnowledgeIntegration?.updateStatus();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (viewName === 'now') {
        fetchNowMarkdown();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      document.title = viewName === 'garden' && gardenMode === 'reader' && vault[activeNoteId]
        ? `${vault[activeNoteId].title} | Dheeraj Karki`
        : viewName === 'garden' ? 'Digital Garden | Dheeraj Karki'
        : viewName === 'about' ? 'About | Dheeraj Karki'
        : viewName === 'now' ? 'Now | Dheeraj Karki'
        : viewName === 'knowledge' ? 'Knowledge | Dheeraj Karki'
        : siteTitle;
      if (updateUrl) writePageUrl(viewName);
    }

    // ================= MOBILE DRAWER LOGIC =================
    function openMobileDrawer(mode) {
      const drawer = document.getElementById('mobileDrawer');
      const title = document.getElementById('mobileDrawerTitle');
      const notesView = document.getElementById('mobileDrawerNotesView');
      const graphView = document.getElementById('mobileDrawerGraphView');

      drawer.classList.add('open');

      if (mode === 'index') {
        title.textContent = 'Browse Digital Garden Notes';
        notesView.style.display = 'block';
        graphView.style.display = 'none';
        renderMobileNotesList();
      } else {
        title.textContent = 'Knowledge Graph Map';
        notesView.style.display = 'none';
        graphView.style.display = 'block';
        setTimeout(initMobileGraph, 80);
      }
    }

    function closeMobileDrawer(e) {
      if (e && e.target !== e.currentTarget && e.target.tagName !== 'BUTTON') return;
      document.getElementById('mobileDrawer').classList.remove('open');
    }

    function renderMobileNotesList() {
      const container = document.getElementById('mobileNotesListContainer');
      if (!container) return;
      const filtered = Object.values(vault)
        .filter(n => currentStageFilter === 'all' || n.stage === currentStageFilter)
        .sort((a, b) => a.title.localeCompare(b.title));

      container.replaceChildren();
      if (!filtered.length) {
        const empty = document.createElement('p');
        empty.style.cssText = 'padding:10px; color:var(--text-muted); font-size:13px;';
        empty.textContent = 'No matching notes.';
        container.append(empty);
        return;
      }
      for (const n of filtered) {
        const isActive = n.id === activeNoteId;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mobile-note-btn' + (isActive ? ' is-active' : '');
        if (isActive) btn.setAttribute('aria-current', 'true');
        const title = document.createElement('span');
        title.style.cssText = 'display:block; font-family:var(--font-serif);';
        title.textContent = n.title;
        const meta = document.createElement('span');
        meta.style.cssText = 'display:block; font-family:var(--font-mono); font-size:10px; color:var(--text-muted); margin-top:2px;';
        meta.textContent = `${n.stage} · ${formatFolderLabel(n.folder)}`;
        btn.append(title, meta);
        btn.addEventListener('click', () => { closeMobileDrawer(); loadGardenNote(n.id); });
        container.append(btn);
      }
    }

    function getGraphPalette() {
      const styles = getComputedStyle(document.documentElement);
      return {
        accent: styles.getPropertyValue('--accent').trim(),
        detail: styles.getPropertyValue('--season-detail').trim(),
        muted: styles.getPropertyValue('--text-muted').trim(),
        border: styles.getPropertyValue('--border-strong').trim(),
        seedling: styles.getPropertyValue('--graph-seedling').trim(),
        budding: styles.getPropertyValue('--graph-budding').trim(),
        evergreen: styles.getPropertyValue('--graph-evergreen').trim()
      };
    }

    function initMobileGraph() {
      const canvas = document.getElementById('mobileGraphCanvas');
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width * (window.devicePixelRatio || 1)));
      canvas.height = 260 * (window.devicePixelRatio || 1);

      const keys = Object.keys(vault);
      const w = canvas.width;
      const h = canvas.height;

      const mNodes = keys.map((key, i) => {
        const angle = (i / Math.max(1, keys.length)) * Math.PI * 2;
        return {
          id: key,
          x: w / 2 + Math.cos(angle) * (w * 0.35),
          y: h / 2 + Math.sin(angle) * (h * 0.28),
          stage: vault[key].stage
        };
      });

      const ctx = canvas.getContext('2d');
      const palette = getGraphPalette();
      const lineColor = palette.border;
      const activeLineColor = palette.accent;

      ctx.clearRect(0, 0, w, h);

      // Edges
      Object.keys(vault).forEach(sId => {
        const sNode = mNodes.find(n => n.id === sId);
        if (!sNode) return;
        getOutgoingNoteIds(vault[sId].content).forEach(tId => {
          const tNode = mNodes.find(n => n.id === tId);
          if (tNode) {
            const isConn = sId === activeNoteId || tId === activeNoteId;
            ctx.beginPath();
            ctx.moveTo(sNode.x, sNode.y);
            ctx.lineTo(tNode.x, tNode.y);
            ctx.strokeStyle = isConn ? activeLineColor : lineColor;
            ctx.lineWidth = isConn ? 1.5 : 1;
            ctx.stroke();
          }
        });
      });

      // Nodes
      mNodes.forEach(n => {
        const isCurrent = n.id === activeNoteId;
        ctx.beginPath();
        ctx.arc(n.x, n.y, isCurrent ? 8 * (window.devicePixelRatio || 1) : 5 * (window.devicePixelRatio || 1), 0, Math.PI * 2);
        ctx.fillStyle = palette[n.stage] || palette.border;
        ctx.fill();
        if (isCurrent) {
          ctx.lineWidth = 2.5 * (window.devicePixelRatio || 1);
          ctx.strokeStyle = palette.accent;
          ctx.stroke();
        }

        ctx.font = `${Math.round(10 * (window.devicePixelRatio || 1))}px "JetBrains Mono"`;
        ctx.fillStyle = isCurrent ? palette.accent : palette.muted;
        ctx.textAlign = 'center';
        const title = vault[n.id].title;
        const maxChars = 28;
        const label = title.length > maxChars ? title.slice(0, maxChars - 1) + '…' : title;
        ctx.fillText(label, n.x, n.y + 17 * (window.devicePixelRatio || 1));
      });

      canvas.onclick = (e) => {
        const cRect = canvas.getBoundingClientRect();
        const clickX = (e.clientX - cRect.left) * (window.devicePixelRatio || 1);
        const clickY = (e.clientY - cRect.top) * (window.devicePixelRatio || 1);

        for (const n of mNodes) {
          const dist = Math.hypot(n.x - clickX, n.y - clickY);
          if (dist < 20 * (window.devicePixelRatio || 1)) {
            closeMobileDrawer();
            loadGardenNote(n.id);
            break;
          }
        }
      };
    }

    function openNoteInGarden(id) {
      if (!vault[id]) return;
      activeNoteId = id;
      switchView('garden', true, { mode: 'reader' });
    }

    // 4. PARSER & WIKILINKS
    function resolveNoteLink(link) {
      const key = link.split('|')[0].split('#')[0].trim().replace(/\.md$/i, '').toLowerCase();
      return vault[key] || Object.values(vault).find(note =>
        note.title.toLowerCase() === key || note.id.split('/').pop() === key || note.id === key.replace(/\s+/g, '-'));
    }

    function getOutgoingNoteIds(content) {
      const outgoing = new Set();
      marked.walkTokens(marked.lexer(content), token => {
        if (token.type !== 'obsidianLink' || token.embed) return;
        const target = resolveNoteLink(token.target);
        if (target) outgoing.add(target.id);
      });
      return [...outgoing];
    }

    function parseWikilinks(text) {
      return DOMPurify.sanitize(marked.parseInline(text));
    }

    const mathExtension = markedKatex({ throwOnError: false, trust: false, nonStandard: true });
    const blockMath = mathExtension.extensions.find(extension => extension.name === 'blockKatex');
    blockMath.start = source => {
      const match = /(?:^|\n)[ \t]{0,3}\$\$(?!\$)/.exec(source);
      return match ? match.index + (match[0].startsWith('\n') ? 1 : 0) : undefined;
    };
    blockMath.tokenizer = source => {
      const match = /^[ \t]{0,3}\$\$[ \t]*\r?\n([\s\S]+?)\r?\n[ \t]{0,3}\$\$[ \t]*(?:\r?\n|$)/.exec(source)
        || /^[ \t]{0,3}\$\$([^\r\n]+?)\$\$[ \t]*(?:\r?\n|$)/.exec(source);
      if (match) return { type: 'blockKatex', raw: match[0], text: match[1].trim(), displayMode: true };
    };
    marked.use(mathExtension);

    marked.use({
      extensions: [{
        name: 'obsidianLink',
        level: 'inline',
        start(source) { return source.search(/!?\[\[/); },
        tokenizer(source) {
          const match = /^(!?)\[\[([^\]\n]+)\]\]/.exec(source);
          if (match) return { type: 'obsidianLink', raw: match[0], embed: Boolean(match[1]), target: match[2] };
        },
        renderer(token) {
          if (this.parser.options.privateMode) {
            if (token.embed) {
              const targetPath = token.target.split('|')[0].split('#')[0].trim();
              if (/\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(targetPath) || /(^|\/)figures?\//i.test(targetPath)) {
                return '';
              }
            }
            const label = token.target.split('|').at(-1);
            return (token.embed ? '!' : '') + '<code>' + esc('[[' + label + ']]') + '</code>';
          }
          const [path, alias] = token.target.split('|');
          if (token.embed) {
            const [cleanPath, rawHash] = path.split('#');
            const hashFlag = (rawHash || '').trim().toLowerCase();
            const image = document.createElement('img');
            const assetPath = cleanPath.includes('/') ? cleanPath.replace(/^\/?/, '') : `__support/${cleanPath}`;
            image.src = assetPath.split('/').map(encodeURIComponent).join('/');
            image.alt = alias && !/^\d+(x\d+)?$/.test(alias) ? alias : cleanPath;
            if (alias && /^\d+(x\d+)?$/.test(alias)) image.width = Number(alias.split('x')[0]);
            if (hashFlag === 'right' || hashFlag === 'left') image.className = `prose-float-img-${hashFlag}`;
            return image.outerHTML;
          }
          const key = path.split('#')[0].trim().replace(/\.md$/i, '').toLowerCase();
          const target = resolveNoteLink(path);
          const link = document.createElement('a');
          link.className = 'wikilink';
          link.dataset.target = target ? target.id : key;
          link.href = '#';
          link.textContent = alias || (target ? target.title : path);
          return link.outerHTML;
        }
      }]
    });

    document.addEventListener('click', event => {
      const link = event.target.closest('a.wikilink[data-target]');
      if (!link) return;
      event.preventDefault();
      const resolved = resolveNoteLink(link.dataset.target);
      openNoteInGarden(resolved ? resolved.id : link.dataset.target);
    });

    GardenWidgets.install(marked);

    function renderMarkdown(md, options = {}) {
      const container = document.createElement('div');
      // Garden and Knowledge share this exact parsing/sanitisation pipeline.
      // Private mode blocks network-capable embedded elements without removing KaTeX geometry.
      const config = options.privateMode ? {
        USE_PROFILES:{html:true},
        FORBID_TAGS:['img','iframe','svg','video','audio','object','embed','form','input','button','style'],
        FORBID_ATTR:['srcset','src','formaction','target']
      } : undefined;
      container.innerHTML = DOMPurify.sanitize(marked.parse(md, options), config);
      container.querySelectorAll('blockquote').forEach(quote => {
        const firstParagraph = quote.firstElementChild;
        if (!firstParagraph || firstParagraph.tagName !== 'P') return;
        const marker = /^\[!([\w-]+)\]([+-])?(?:[ \t]+([^\n]*))?(?:\n|$)/.exec(firstParagraph.textContent);
        if (!marker) return;
        const callout = document.createElement(marker[2] ? 'details' : 'aside');
        callout.className = 'callout';
        callout.dataset.callout = marker[1].toLowerCase();
        if (marker[2] === '+') callout.open = true;
        const title = document.createElement(marker[2] ? 'summary' : 'div');
        title.className = 'callout-title';
        title.textContent = marker[3] || marker[1];
        const firstNode = firstParagraph.firstChild;
        if (firstNode && firstNode.nodeType === Node.TEXT_NODE) {
          firstNode.textContent = firstNode.textContent.slice(marker[0].length);
        }
        callout.append(title, ...quote.childNodes);
        quote.replaceWith(callout);
      });
      container.querySelectorAll('table').forEach(table => {
        if (table.closest('.garden-widget')) return;
        table.classList.add('markdown-table');
        table.querySelectorAll('thead th').forEach(cell => { cell.scope = 'col'; });
        const wrapper = document.createElement('div');
        wrapper.className = 'table-scroll';
        wrapper.tabIndex = 0;
        wrapper.setAttribute('role', 'region');
        wrapper.setAttribute('aria-label', table.caption?.textContent || 'Data table');
        table.before(wrapper);
        wrapper.append(table);
      });
      container.querySelectorAll('p > img.prose-float-img-right, p > img.prose-float-img-left').forEach(img => {
        const p = img.parentElement;
        if (!p || p.childNodes.length !== 1) return;
        const side = img.classList.contains('prose-float-img-left') ? 'left' : 'right';
        const figure = document.createElement('figure');
        figure.className = `prose-float prose-float-${side}`;
        const nextP = p.nextElementSibling;
        figure.append(img);
        if (nextP && nextP.tagName === 'P' && nextP.children.length === 1 && nextP.firstElementChild.tagName === 'EM' && nextP.textContent.trim() === nextP.firstElementChild.textContent.trim()) {
          const cap = document.createElement('figcaption');
          cap.textContent = nextP.firstElementChild.textContent.trim();
          const hint = document.createElement('span');
          hint.className = 'prose-float-hint';
          hint.textContent = 'Click to enlarge';
          cap.append(hint);
          figure.append(cap);
          nextP.remove();
        }
        p.replaceWith(figure);
      });
      return container.innerHTML;
    }
    window.gardenRenderMarkdown = renderMarkdown;

    function renderMermaidDiagrams(container) {
      const blocks = [...container.querySelectorAll('pre > code.language-mermaid')];
      if (!blocks.length) return;

      // Layout needs a real viewport. Keep the renderer inside the article so
      // closing or replacing a private note also discards its rendering context.
      const frame = document.createElement('iframe');
      frame.className = 'mermaid-render-frame';
      frame.setAttribute('sandbox', 'allow-scripts');
      frame.setAttribute('aria-hidden', 'true');
      frame.tabIndex = -1;
      frame.src = 'js/mermaid-frame.html';
      frame.onload = () => {
        if (!frame.isConnected) return;
        const channel = new MessageChannel();
        channel.port1.onmessage = ({data: diagrams}) => {
          channel.port1.close();
          frame.remove();
          diagrams.forEach((diagram, index) => {
            const code = blocks[index];
            if (!diagram || !container.contains(code)) return;
            const image = document.createElement('img');
            image.className = 'mermaid-diagram';
            image.alt = diagram.description || code.textContent.trim();
            image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(diagram.svg);
            code.parentElement.replaceWith(image);
          });
        };
        // Sandboxed frames have an opaque origin. The reply is scoped to this port.
        frame.contentWindow.postMessage(blocks.map(code => code.textContent), '*', [channel.port2]);
      };
      container.append(frame);
    }

    // Shared resizing for the Garden and Knowledge side panels.
    // Only layout widths persist in sessionStorage, never private note data.
    (() => {
      for (const pane of document.querySelectorAll('.resizable-garden')) {
        const id=pane.id;
        for (const side of ['left','right']) {
          const fallback=side==='left'?245:270;
          const key='garden-pane:'+id+':'+side;
          const limit=side==='left'?[160,420]:[200,460];
          const resizeTo=value=>{
            const max=Math.min(limit[1],Math.max(limit[0],pane.clientWidth-350));
            const size=Math.max(limit[0],Math.min(max,Math.round(value)));
            pane.style.setProperty('--rail-'+side,size+'px');
            const splitter=pane.querySelector('.garden-splitter-'+side);
            if(splitter)splitter.setAttribute('aria-valuenow',String(size));
            try{sessionStorage.setItem(key,String(size));}catch(_){}
          };
          let previous;try{previous=Number(sessionStorage.getItem(key));}catch(_){}
          if(previous>0)resizeTo(previous);
          const splitter=pane.querySelector('.garden-splitter-'+side);if(!splitter)continue;
          let dragging=false;
          splitter.addEventListener('pointerdown',e=>{
            if(e.button!==0)return; dragging=true;splitter.classList.add('is-dragging');splitter.setPointerCapture(e.pointerId);e.preventDefault();
          });
          splitter.addEventListener('pointermove',e=>{
            if(!dragging)return;
            const rect=pane.getBoundingClientRect();
            resizeTo(side==='left'?e.clientX-rect.left:rect.right-e.clientX);
          });
          const finish=()=>{dragging=false;splitter.classList.remove('is-dragging');};
          splitter.addEventListener('pointerup',finish);
          splitter.addEventListener('pointercancel',finish);
          splitter.addEventListener('keydown',e=>{
            if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
            const current=Number(splitter.getAttribute('aria-valuenow'))||fallback;
            const change=(e.key==='ArrowRight'?1:-1)*12*(side==='left'?1:-1);
            resizeTo(current+change);e.preventDefault();
          });
        }
      }
    })();


    // 5. NOTE RENDERER, TOC & CONTINUITY FOOTER
    function getSortedGardenNotes() {
      const stageRank = { evergreen: 3, budding: 2, seedling: 1 };
      return Object.values(vault).sort((a, b) =>
        (Number(b.featured) - Number(a.featured)) ||
        ((stageRank[b.stage] || 0) - (stageRank[a.stage] || 0)) ||
        String(b.lastTended || '').localeCompare(String(a.lastTended || '')) ||
        a.title.localeCompare(b.title)
      );
    }

    function getReadMinutes(content) {
      const wordCount = (String(content || '').match(/\b\w+\b/g) || []).length;
      return Math.max(1, Math.round(wordCount / 210));
    }

    function renderArticleToc() {
      const section = document.getElementById('gardenTocSection');
      const list = document.getElementById('gardenTocList');
      const body = document.getElementById('noteBody');
      if (!section || !list || !body) return;

      const headings = [...body.querySelectorAll('h2, h3')];
      articleTocHeadings = [];
      if (headings.length < 2) {
        section.hidden = true;
        list.replaceChildren();
        return;
      }

      const usedIds = new Set();
      const buttons = headings.map((el, idx) => {
        const text = el.textContent.trim();
        let slug = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `section-${idx + 1}`;
        while (usedIds.has(slug)) slug += `-${idx + 1}`;
        usedIds.add(slug);
        el.id = slug;
        el.style.scrollMarginTop = '88px';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'garden-toc-link' + (el.tagName === 'H3' ? ' is-h3' : '');
        btn.textContent = text;
        btn.addEventListener('click', () => {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          updateActiveTocHeading(slug);
        });
        articleTocHeadings.push({ id: slug, el, btn });
        return btn;
      });

      list.replaceChildren(...buttons);
      section.hidden = false;
      updateActiveTocHeading(articleTocHeadings[0]?.id);
    }

    function updateActiveTocHeading(forcedId) {
      if (!articleTocHeadings.length) return;
      let activeId = forcedId;
      if (!activeId) {
        activeId = articleTocHeadings[0].id;
        for (const item of articleTocHeadings) {
          const top = item.el.getBoundingClientRect().top;
          if (top <= 130) activeId = item.id;
          else break;
        }
      }
      for (const item of articleTocHeadings) {
        item.btn.classList.toggle('is-active', item.id === activeId);
      }
    }
    window.addEventListener('scroll', () => {
      if (gardenMode === 'reader' && document.getElementById('view-garden')?.classList.contains('active')) {
        updateActiveTocHeading();
      }
    }, { passive: true });

    function copyCurrentNoteLink() {
      const url = new URL(window.location.href);
      if (activeNoteId) {
        url.searchParams.delete('view');
        url.searchParams.set('note', activeNoteId);
      }
      const text = url.href;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(() => {});
      }
      const toast = document.getElementById('copyToast');
      const toastMsg = document.getElementById('toastMessage');
      if (toast && toastMsg) {
        toastMsg.textContent = 'Note link copied to clipboard!';
        toast.style.opacity = '1';
        toast.style.transform = 'translateX(-50%) translateY(0)';
        setTimeout(() => {
          toast.style.opacity = '0';
          toast.style.transform = 'translateX(-50%) translateY(20px)';
        }, 2200);
      }
    }

    function loadGardenNote(id, updateUrl = true) {
      if (!vault[id]) return;
      activeNoteId = id;
      setGardenMode('reader');
      const note = vault[id];

      // Reset raw markdown mode when switching articles
      isRawMd = false;
      const rawBox = document.getElementById('rawMdBox');
      const bodyEl = document.getElementById('noteBody');
      if (rawBox) rawBox.style.display = 'none';
      if (bodyEl) bodyEl.style.display = 'block';
      const rawLabel = document.getElementById('rawToggleLabel');
      if (rawLabel) rawLabel.textContent = '</> Raw .md';

      document.getElementById('crumbFolder').textContent = formatFolderLabel(note.folder);
      document.getElementById('crumbFile').textContent = note.title;
      document.getElementById('noteTitle').textContent = note.title;

      const stageNames = { seedling: 'Seedling', budding: 'Budding', evergreen: 'Evergreen' };
      const stageBadge = document.getElementById('noteStageBadge');
      const stageDot = document.createElement('i');
      stageDot.className = `stage-dot ${note.stage || 'budding'}`;
      stageBadge.replaceChildren(stageDot, document.createTextNode(stageNames[note.stage] || note.stage));

      document.getElementById('noteConfidenceBadge').textContent = `Certainty: ${note.confidence}`;
      const readMinutes = getReadMinutes(note.content);
      document.getElementById('noteTendedBadge').textContent = `${readMinutes} min read · Tended ${note.lastTended}`;

      const tagsHost = document.getElementById('noteTags');
      tagsHost.replaceChildren(...note.tags.map(t => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'note-tag-btn';
        btn.textContent = `#${t}`;
        btn.title = `Browse notes tagged #${t}`;
        btn.addEventListener('click', () => filterByTag(t));
        return btn;
      }));

      bodyEl.innerHTML = renderMarkdown(note.content);
      renderMermaidDiagrams(bodyEl);
      setupImageLightbox(bodyEl);
      renderArticleToc();

      const rawText = "---\n" +
        "title: " + note.title + "\n" +
        "folder: " + note.folder + "\n" +
        "stage: " + note.stage + "\n" +
        "lastTended: " + note.lastTended + "\n" +
        "tags: [" + note.tags.join(', ') + "]\n" +
        "publish: true\n" +
        "---\n\n" +
        note.content;
      if (rawBox) rawBox.textContent = rawText;

      const makeRailLink = targetNote => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'garden-rail-link-btn';
        const titleEl = document.createElement('span');
        titleEl.className = 'garden-rail-link-title';
        titleEl.textContent = targetNote.title;
        const metaEl = document.createElement('span');
        metaEl.className = 'garden-rail-link-meta';
        metaEl.textContent = `${formatFolderLabel(targetNote.folder)} · ${stageNames[targetNote.stage] || targetNote.stage}`;
        btn.append(titleEl, metaEl);
        btn.addEventListener('click', () => loadGardenNote(targetNote.id));
        return btn;
      };

      // Backlinks
      const backlinks = Object.values(vault).filter(n => n.id !== id && getOutgoingNoteIds(n.content).includes(id));
      document.getElementById('backlinksBadge').textContent = backlinks.length;
      const backlinksHost = document.getElementById('backlinksContainer');
      if (backlinks.length) {
        backlinksHost.replaceChildren(...backlinks.map(makeRailLink));
      } else {
        backlinksHost.innerHTML = '<div class="garden-rail-empty">No incoming backlinks yet.</div>';
      }

      // Outgoing links
      const outgoingIds = getOutgoingNoteIds(note.content);
      document.getElementById('outgoingBadge').textContent = outgoingIds.length;
      const outgoingHost = document.getElementById('outgoingContainer');
      if (outgoingIds.length) {
        outgoingHost.replaceChildren(...outgoingIds.map(o => makeRailLink(vault[o])));
      } else {
        outgoingHost.innerHTML = '<div class="garden-rail-empty">No outgoing links yet.</div>';
      }

      // End-of-article connected notes (especially helpful on mobile & focus reading)
      const connectedMap = new Map();
      backlinks.forEach(n => connectedMap.set(n.id, n));
      outgoingIds.forEach(o => { if (vault[o]) connectedMap.set(o, vault[o]); });
      const connectedWrap = document.getElementById('gardenFooterConnected');
      const connectedChips = document.getElementById('gardenFooterConnectedChips');
      if (connectedWrap && connectedChips) {
        if (connectedMap.size) {
          connectedWrap.hidden = false;
          connectedChips.replaceChildren(...[...connectedMap.values()].map(c => {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'garden-connected-chip';
            const dot = document.createElement('i');
            dot.className = `stage-dot ${c.stage || 'budding'}`;
            chip.append(dot, document.createTextNode(c.title));
            chip.addEventListener('click', () => loadGardenNote(c.id));
            return chip;
          }));
        } else {
          connectedWrap.hidden = true;
          connectedChips.replaceChildren();
        }
      }

      // Previous / Next continuity cards
      const prevNextHost = document.getElementById('gardenPrevNext');
      if (prevNextHost) {
        const ordered = getSortedGardenNotes();
        const idx = ordered.findIndex(n => n.id === id);
        const prev = idx > 0 ? ordered[idx - 1] : null;
        const next = idx >= 0 && idx < ordered.length - 1 ? ordered[idx + 1] : null;
        const navCards = [];
        const makeNavCard = (dirLabel, target, isNext) => {
          const card = document.createElement('button');
          card.type = 'button';
          card.className = 'garden-nav-card' + (isNext ? ' is-next' : '');
          const dir = document.createElement('span');
          dir.className = 'garden-nav-dir';
          dir.textContent = dirLabel;
          const title = document.createElement('span');
          title.className = 'garden-nav-title';
          title.textContent = target.title;
          card.append(dir, title);
          card.addEventListener('click', () => loadGardenNote(target.id));
          return card;
        };
        if (prev) navCards.push(makeNavCard('← Previous note', prev, false));
        else if (next) navCards.push(document.createElement('div'));
        if (next) navCards.push(makeNavCard('Next note →', next, true));
        prevNextHost.replaceChildren(...navCards);
      }

      setupHoverTooltips();
      requestAnimationFrame(initGraph);
      renderGraphNavigation();
      window.scrollTo({ top: 0, behavior: 'auto' });
      if (document.getElementById('view-garden')?.classList.contains('active')) {
        document.title = `${note.title} | Dheeraj Karki`;
        if (updateUrl) writePageUrl('garden');
      }
    }

    // 6. GARDEN INDEX & EXPLORER HELPER
    // Shared Obsidian-like explorer row used by private Knowledge view.
    function gardenExplorerRow({label, depth, folder=false, open=false, selected=false, meta='', hue=null, onClick}) {
      const row=document.createElement('button');row.type='button';row.className='garden-explorer-row'+(folder?' is-folder':' is-note');
      row.style.setProperty('--depth',String(Math.min(depth,16)));
      row.setAttribute('aria-label', meta ? `${label} (${meta})` : label);
      row.title=label;
      if(selected)row.setAttribute('aria-current','true');
      if(folder)row.setAttribute('aria-expanded',String(open));
      if(folder){
        const twist=document.createElement('span');twist.className='garden-explorer-twist';twist.setAttribute('aria-hidden','true');twist.textContent=open?'▾':'▸';
        row.append(twist);
        if(hue!==null){
          const dot=document.createElement('span');dot.className='kr-folder-dot';dot.setAttribute('aria-hidden','true');
          dot.style.background=`hsl(${hue} 42% 52%)`;
          row.append(dot);
        }
      }
      const body=document.createElement('span');body.className='garden-explorer-name';body.textContent=label;
      row.append(body);
      if(meta){
        const badge=document.createElement('span');badge.className='kr-explorer-count';badge.setAttribute('aria-hidden','true');badge.textContent=String(meta);
        row.append(badge);
      }
      row.addEventListener('click',onClick);return row;
    }

    function syncGardenFilterUrl() {
      if (gardenMode === 'index' && document.getElementById('view-garden')?.classList.contains('active')) {
        writePageUrl('garden', { replace: true });
      }
    }

    function setGardenTopic(topic) {
      gardenTopicFilter = topic || 'all';
      renderGardenIndex();
      syncGardenFilterUrl();
    }

    function clearGardenTagFilter() {
      gardenTagFilter = '';
      renderGardenIndex();
      syncGardenFilterUrl();
    }

    function renderGardenIndex() {
      const grid = document.getElementById('gardenIndexGrid');
      const topicsHost = document.getElementById('gardenIndexTopics');
      const kicker = document.getElementById('gardenIndexKicker');
      const countLabel = document.getElementById('noteCountLabel');
      const tagChip = document.getElementById('gardenActiveTagChip');
      if (!grid) return;

      const all = getSortedGardenNotes();
      if (!gardenNotesReady && !all.length) {
        if (countLabel) countLabel.textContent = 'Loading public notes…';
        grid.innerHTML = '<div class="garden-index-empty">Loading public notes…</div>';
        return;
      }
      if (kicker) kicker.textContent = `DIGITAL GARDEN · ${all.length} PUBLIC ${all.length === 1 ? 'NOTE' : 'NOTES'}`;

      // Topic pills auto-generated from folders
      const folderCounts = new Map();
      for (const n of all) folderCounts.set(n.folder, (folderCounts.get(n.folder) || 0) + 1);
      if (gardenTopicFilter !== 'all' && !folderCounts.has(gardenTopicFilter)) gardenTopicFilter = 'all';

      if (topicsHost) {
        const pills = [{ id: 'all', label: 'All topics', count: all.length }]
          .concat([...folderCounts.keys()].sort().map(f => ({ id: f, label: formatFolderLabel(f), count: folderCounts.get(f) })));
        topicsHost.replaceChildren(...pills.map(p => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `home-topic-pill${gardenTopicFilter === p.id ? ' active' : ''}`;
          btn.setAttribute('aria-pressed', String(gardenTopicFilter === p.id));
          btn.onclick = () => setGardenTopic(p.id);
          const countEl = document.createElement('span');
          countEl.className = 'home-topic-count';
          countEl.textContent = String(p.count);
          btn.append(document.createTextNode(`${p.label} `), countEl);
          return btn;
        }));
      }

      if (tagChip) {
        if (gardenTagFilter) {
          tagChip.hidden = false;
          tagChip.textContent = `#${gardenTagFilter} ×`;
          tagChip.title = `Clear #${gardenTagFilter} filter`;
        } else {
          tagChip.hidden = true;
        }
      }

      const query = (document.getElementById('sidebarSearch')?.value || '').trim().toLocaleLowerCase();
      const filtered = all.filter(n =>
        (gardenTopicFilter === 'all' || n.folder === gardenTopicFilter) &&
        (currentStageFilter === 'all' || n.stage === currentStageFilter) &&
        (!gardenTagFilter || n.tags.some(t => t.toLocaleLowerCase() === gardenTagFilter.toLocaleLowerCase())) &&
        (!query || n.title.toLocaleLowerCase().includes(query) || n.summary.toLocaleLowerCase().includes(query) || n.tags.some(t => t.toLocaleLowerCase().includes(query)) || n.folder.toLocaleLowerCase().includes(query))
      );

      if (countLabel) countLabel.textContent = `Showing ${filtered.length} of ${all.length} ${all.length === 1 ? 'note' : 'notes'}`;

      if (!filtered.length) {
        grid.innerHTML = '<div class="garden-index-empty">No notes match the current filters. Try clearing your search or stage filter.</div>';
        return;
      }

      const stageNames = { seedling: 'Seedling', budding: 'Budding', evergreen: 'Evergreen' };
      grid.replaceChildren(...filtered.map(note => {
        const card = document.createElement('a');
        card.className = 'garden-index-card';
        card.href = `?note=${encodeURIComponent(note.id)}`;
        card.addEventListener('click', e => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          loadGardenNote(note.id);
        });

        const metaRow = document.createElement('div');
        metaRow.className = 'garden-card-meta';
        const topicSpan = document.createElement('span');
        topicSpan.className = 'garden-card-topic';
        const dot = document.createElement('i');
        dot.className = `stage-dot ${note.stage || 'budding'}`;
        topicSpan.append(dot, document.createTextNode(`${formatFolderLabel(note.folder)} · ${stageNames[note.stage] || note.stage}`));
        const timeSpan = document.createElement('span');
        timeSpan.textContent = `${getReadMinutes(note.content)} min${note.lastTended ? ` · ${note.lastTended}` : ''}`;
        metaRow.append(topicSpan, timeSpan);

        const h3 = document.createElement('h3');
        h3.textContent = note.title;
        const p = document.createElement('p');
        p.textContent = note.summary;

        const foot = document.createElement('div');
        foot.className = 'garden-card-foot';
        const tagsWrap = document.createElement('div');
        tagsWrap.className = 'garden-card-tags';
        note.tags.slice(0, 3).forEach(t => {
          const span = document.createElement('span');
          span.className = 'garden-card-tag';
          span.textContent = `#${t}`;
          tagsWrap.append(span);
        });
        const cta = document.createElement('span');
        cta.className = 'garden-card-cta';
        cta.innerHTML = 'Read note <span aria-hidden="true">↗</span>';
        foot.append(tagsWrap, cta);

        card.append(metaRow, h3, p, foot);
        return card;
      }));
    }

    function renderSidebarNotes() {
      renderGardenIndex();
    }

    function filterByTag(tag) {
      gardenTagFilter = tag;
      gardenTopicFilter = 'all';
      currentStageFilter = 'all';
      document.querySelectorAll('#f-all, #f-seedling, #f-budding, #f-evergreen').forEach(b => b.classList.remove('active'));
      document.getElementById('f-all')?.classList.add('active');
      showGardenIndex(true);
    }

    function filterStage(st) {
      currentStageFilter = st;
      document.querySelectorAll('#f-all, #f-seedling, #f-budding, #f-evergreen').forEach(b => b.classList.remove('active'));
      document.getElementById(`f-${st}`)?.classList.add('active');
      renderGardenIndex();
      renderMobileNotesList();
      syncGardenFilterUrl();
    }

    function toggleRawView() {
      isRawMd = !isRawMd;
      document.getElementById('rawMdBox').style.display = isRawMd ? 'block' : 'none';
      document.getElementById('noteBody').style.display = isRawMd ? 'none' : 'block';
      document.getElementById('rawToggleLabel').textContent = isRawMd ? 'Read Prose' : '</> Raw .md';
    }

    // 7. HOVER TOOLTIPS
    function setupHoverTooltips() {
      const pop = document.getElementById('hoverPopover');
      document.querySelectorAll('.wikilink').forEach(link => {
        link.addEventListener('mouseenter', () => {
          const target = vault[link.getAttribute('data-target')];
          if (!target) return;
          document.getElementById('popTitle').textContent = target.title;
          document.getElementById('popSummary').textContent = target.summary;
          document.getElementById('popStage').textContent = target.stage;

          const rect = link.getBoundingClientRect();
          pop.style.left = `${Math.min(window.innerWidth - 270, Math.max(10, rect.left))}px`;
          pop.style.top = `${rect.bottom + 6}px`;
          pop.classList.add('visible');
        });
        link.addEventListener('mouseleave', () => pop.classList.remove('visible'));
      });
    }


    function renderGraphNavigation() {
      const notes = Object.values(vault);
      const containers = ['expandedGraphNavigation', 'mobileGraphNavigation'];
      for (const id of containers) {
        const host = document.getElementById(id);
        if (!host) continue;
        host.replaceChildren();
        if (!notes.length) { host.textContent = 'No published notes available.'; continue; }
        for (const note of notes) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'graph-note-link';
          button.textContent = `${({seedling:'🌱',budding:'🌿',evergreen:'🌳'}[note.stage] || '•')} ${note.title}`;
          button.setAttribute('aria-current', note.id === activeNoteId ? 'true' : 'false');
          button.title = `Open ${note.title}`;
          button.addEventListener('click', () => {
            if (graphExpanded) closeGardenGraph();
            closeMobileDrawer();
            openNoteInGarden(note.id);
          });
          host.append(button);
        }
      }
    }

    // Interactive graph explorer. Nodes and edges are always built from the public vault.
    const graphCanvasHome = document.getElementById('graphCanvas').parentElement;
    let graphExpanded = false;
    let graphPreviousFocus = null;
    let graphNodes = [];
    let graphHoverId = null;
    const graphCamera = { scale: 1, x: 0, y: 0 };
    let graphFitScale = 1;
    const graphPointers = new Map();
    let graphGesture = null;
    let graphPointerMoved = false;
    const graphCanvas = document.getElementById('graphCanvas');
    function gardenIsMobile() { return window.matchMedia('(max-width: 900px)').matches; }
    function setGardenReadingFocus(enabled) {
      const garden = document.getElementById('view-garden');
      garden.classList.toggle('reading-focus', enabled);
      const button = document.getElementById('focusReadingBtn');
      button.setAttribute('aria-pressed', String(enabled));
      button.textContent = enabled ? 'Exit focus' : 'Focus reading';
      document.getElementById('restoreRailsBtn').hidden = !enabled;
      if (graphExpanded) closeGardenGraph();
      if (!gardenIsMobile()) requestAnimationFrame(initGraph);
    }
    document.addEventListener('keydown', (e) => {
      const g = document.getElementById('view-garden');
      if (e.key === 'Escape' && g.classList.contains('reading-focus') && !graphExpanded) setGardenReadingFocus(false);
    });
    function toggleGardenReadingFocus() { setGardenReadingFocus(!document.getElementById('view-garden').classList.contains('reading-focus')); }
    function restoreGardenRails() { setGardenReadingFocus(false); }
    function expandedSize() { return { w: graphCanvas.clientWidth || 1, h: graphCanvas.clientHeight || 1 }; }
    function graphToWorld(x, y) { return { x: (x - graphCamera.x) / graphCamera.scale, y: (y - graphCamera.y) / graphCamera.scale }; }
    function updateGraphZoomLabel() {
      const label = document.getElementById('gardenGraphZoomLabel');
      if (label) label.textContent = `${Math.round(graphCamera.scale / graphFitScale * 100)}%`;
    }
    function fitGardenGraph() {
      const { w, h } = expandedSize();
      if (!graphNodes.length || !graphExpanded) return;
      const xs = graphNodes.map(n => n.x), ys = graphNodes.map(n => n.y);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
      const spanX = Math.max(140, maxX - minX + 160), spanY = Math.max(110, maxY - minY + 100);
      graphCamera.scale = Math.min(3, Math.max(.4, Math.min(w / spanX, h / spanY)));
      graphFitScale = graphCamera.scale;
      graphCamera.x = w / 2 - (minX + maxX) / 2 * graphCamera.scale;
      graphCamera.y = h / 2 - (minY + maxY) / 2 * graphCamera.scale;
      updateGraphZoomLabel(); drawGraph();
    }
    function resetGardenGraph() { fitGardenGraph(); }
    function zoomGardenGraph(multiplier, atX, atY) {
      if (!graphExpanded) return;
      const { w, h } = expandedSize();
      const px = atX ?? w / 2, py = atY ?? h / 2;
      const world = graphToWorld(px, py);
      graphCamera.scale = Math.min(graphFitScale * 4, Math.max(graphFitScale * .5, graphCamera.scale * multiplier));
      graphCamera.x = px - world.x * graphCamera.scale;
      graphCamera.y = py - world.y * graphCamera.scale;
      updateGraphZoomLabel(); drawGraph();
    }
    function expandGardenGraph() {
      if (graphExpanded) return;
      graphPreviousFocus = document.activeElement;
      const overlay = document.getElementById('gardenGraphOverlay');
      overlay.hidden = false;
      document.getElementById('gardenGraphExpandedHost').appendChild(graphCanvas);
      graphExpanded = true;
      document.body.classList.add('garden-graph-open');
      requestAnimationFrame(() => { initGraph(); fitGardenGraph(); document.getElementById('gardenGraphZoomIn').focus(); });
    }
    function closeGardenGraph() {
      if (!graphExpanded) return;
      graphPointers.clear(); graphGesture = null;
      graphCanvasHome.appendChild(graphCanvas);
      document.getElementById('gardenGraphOverlay').hidden = true;
      document.body.classList.remove('garden-graph-open');
      graphExpanded = false;
      requestAnimationFrame(initGraph);
      if (graphPreviousFocus && graphPreviousFocus.isConnected) graphPreviousFocus.focus();
    }
    document.getElementById('gardenGraphOverlay').addEventListener('click', function (e) { if (e.target === this) closeGardenGraph(); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && graphExpanded) { e.preventDefault(); closeGardenGraph(); }
      if (!graphExpanded || e.key !== 'Tab') return;
      const controls = Array.from(document.querySelectorAll('#gardenGraphOverlay button:not([disabled])'));
      const i = controls.indexOf(document.activeElement);
      e.preventDefault(); controls[e.shiftKey ? (i <= 0 ? controls.length - 1 : i - 1) : (i < 0 || i === controls.length - 1 ? 0 : i + 1)].focus();
    });
    function initGraph() {
      if (!graphCanvas.parentElement) return;
      const dpr = window.devicePixelRatio || 1;
      const width = graphCanvas.clientWidth || graphCanvas.parentElement.clientWidth || 1;
      const height = graphExpanded ? graphCanvas.clientHeight || 350 : 220;
      graphCanvas.width = Math.max(1, Math.round(width * dpr));
      graphCanvas.height = Math.max(1, Math.round(height * dpr));
      const keys = Object.keys(vault);
      // Stable model coordinates across sidebar and expanded view; never invent an edge.
      graphNodes = keys.map((key, i) => {
        const a = i * Math.PI * (3 - Math.sqrt(5));
        const radius = keys.length <= 2 ? 115 : (keys.length <= 7 ? 68 * Math.sqrt(i + 0.5) : 55 * Math.sqrt(i));
        return { id:key, x:Math.cos(a)*radius, y:Math.sin(a)*radius, stage:vault[key].stage };
      });
      if (!graphExpanded) {
        graphCamera.scale = Math.min(1, width / 430);
        graphCamera.x = width / 2;
        graphCamera.y = height / 2;
      }
      drawGraph(); renderGraphNavigation();
    }
    function drawGraph() {
      if (!graphCanvas.width) return;
      const ctx = graphCanvas.getContext('2d');
      const dpr = window.devicePixelRatio || 1;
      const w = graphCanvas.width / dpr, h = graphCanvas.height / dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const palette = getGraphPalette();
      // Faint dotted axes give panning/zooming an unobtrusive spatial reference.
      if (graphExpanded) {
        const step = 40 * graphCamera.scale;
        if (step >= 12) {
          ctx.fillStyle = palette.border;
          for (let x = ((graphCamera.x % step) + step) % step; x < w; x += step)
            for (let y = ((graphCamera.y % step) + step) % step; y < h; y += step)
              ctx.fillRect(x, y, 1.2, 1.2);
        }
      }
      ctx.save();
      ctx.translate(graphCamera.x, graphCamera.y);
      ctx.scale(graphCamera.scale, graphCamera.scale);
      const byId = new Map(graphNodes.map(n => [n.id, n]));
      Object.keys(vault).forEach(sId => {
        const source = byId.get(sId);
        if (!source) return;
        getOutgoingNoteIds(vault[sId].content).forEach(tId => {
          const target = byId.get(tId);
          if (!target) return;
          const connected = sId === activeNoteId || tId === activeNoteId;
          ctx.beginPath(); ctx.moveTo(source.x, source.y); ctx.lineTo(target.x, target.y);
          ctx.strokeStyle = connected ? palette.accent : palette.border;
          ctx.lineWidth = (connected ? 2 : 1.3) / graphCamera.scale; ctx.stroke();
        });
      });
      const connectedToActive = new Set();
      if (activeNoteId && vault[activeNoteId]) {
        getOutgoingNoteIds(vault[activeNoteId].content).forEach(t => connectedToActive.add(t));
        Object.keys(vault).forEach(s => {
          if (getOutgoingNoteIds(vault[s].content).includes(activeNoteId)) connectedToActive.add(s);
        });
      }
      graphNodes.forEach(n => {
        const current = n.id === activeNoteId;
        const hovered = n.id === graphHoverId;
        const neighbor = connectedToActive.has(n.id);
        const radius = ((current || hovered) ? 8.5 : (neighbor ? 6.5 : 5.5)) / graphCamera.scale;
        ctx.beginPath(); ctx.arc(n.x, n.y, radius, 0, Math.PI*2);
        ctx.fillStyle = palette[n.stage] || palette.border;
        ctx.globalAlpha = (graphExpanded || current || hovered || neighbor || !activeNoteId) ? 1 : 0.65;
        ctx.fill();
        ctx.globalAlpha = 1;
        if (current || hovered) { ctx.strokeStyle = palette.accent; ctx.lineWidth = 2.6 / graphCamera.scale; ctx.stroke(); }
        const showLabel = graphExpanded || current || hovered;
        if (!showLabel) return;
        ctx.font = `${(graphExpanded ? 12 : 10.5) / graphCamera.scale}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        const title = vault[n.id].title;
        const maxChars = graphExpanded ? 55 : 26;
        const text = title.length > maxChars ? title.slice(0,maxChars-1)+'…' : title;
        const ty = n.y + 13 / graphCamera.scale;
        const pad = 10 / graphCamera.scale;
        const halfText = ctx.measureText(text).width / 2;
        const minWorldX = (0 - graphCamera.x) / graphCamera.scale + halfText + pad;
        const maxWorldX = (w - graphCamera.x) / graphCamera.scale - halfText - pad;
        const tx = graphExpanded ? n.x : Math.min(maxWorldX, Math.max(minWorldX, n.x));
        ctx.lineWidth = 3.5 / graphCamera.scale;
        ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#181d1a';
        ctx.strokeText(text, tx, ty);
        ctx.fillStyle = (current || hovered) ? palette.accent : palette.muted;
        ctx.fillText(text, tx, ty);
      });
      ctx.restore();
    }
    function graphRelativePoint(e) { const r=graphCanvas.getBoundingClientRect(); return {x:e.clientX-r.left,y:e.clientY-r.top}; }
    graphCanvas.addEventListener('wheel', e => {
      if (!graphExpanded) return;
      e.preventDefault();
      const p=graphRelativePoint(e);
      zoomGardenGraph(Math.exp(-e.deltaY*0.0015),p.x,p.y);
    }, {passive:false});
    graphCanvas.addEventListener('pointerdown', e => {
      if (!graphExpanded) return;
      e.preventDefault(); graphCanvas.setPointerCapture(e.pointerId);
      graphPointers.set(e.pointerId,graphRelativePoint(e));
      graphPointerMoved=false;
      if(graphPointers.size===2){const [a,b]=[...graphPointers.values()];graphGesture={distance:Math.hypot(a.x-b.x,a.y-b.y),scale:graphCamera.scale,x:graphCamera.x,y:graphCamera.y,mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};}
    });
    graphCanvas.addEventListener('pointermove',e=>{
      if(!graphExpanded||!graphPointers.has(e.pointerId))return;
      const old=graphPointers.get(e.pointerId),p=graphRelativePoint(e);
      graphPointers.set(e.pointerId,p);
      if(Math.hypot(p.x-old.x,p.y-old.y)>1)graphPointerMoved=true;
      if(graphPointers.size===2){
        const [a,b]=[...graphPointers.values()],mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2},distance=Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
        if(!graphGesture)return;
        const scale=Math.min(graphFitScale*4,Math.max(graphFitScale*.5,graphGesture.scale*distance/Math.max(1,graphGesture.distance)));
        const worldX=(graphGesture.mid.x-graphGesture.x)/graphGesture.scale,worldY=(graphGesture.mid.y-graphGesture.y)/graphGesture.scale;
        graphCamera.scale=scale;graphCamera.x=mid.x-worldX*scale;graphCamera.y=mid.y-worldY*scale;
        graphPointerMoved=true;updateGraphZoomLabel();drawGraph();
      }else if(graphPointers.size===1){graphCamera.x+=p.x-old.x;graphCamera.y+=p.y-old.y;drawGraph();}
    });
    function endGraphPointer(e){
      if(!graphPointers.has(e.pointerId))return;
      const p=graphRelativePoint(e),wasSingle=graphPointers.size===1;
      graphPointers.delete(e.pointerId);
      if(graphPointers.size<2)graphGesture=null;
      if(!wasSingle||graphPointerMoved||e.type==='pointercancel')return;
      const world=graphToWorld(p.x,p.y);
      const node=graphNodes.find(n=>Math.hypot(n.x-world.x,n.y-world.y)<15/graphCamera.scale);
      if(node){if(graphExpanded)closeGardenGraph();loadGardenNote(node.id);drawGraph();}
    }
    graphCanvas.addEventListener('pointerup',endGraphPointer);
    graphCanvas.addEventListener('pointercancel',endGraphPointer);
    graphCanvas.addEventListener('mousemove', e => {
      if (graphExpanded) return;
      const p = graphRelativePoint(e), world = graphToWorld(p.x, p.y);
      const hit = graphNodes.find(n => Math.hypot(n.x - world.x, n.y - world.y) < 16 / graphCamera.scale);
      const nextId = hit ? hit.id : null;
      graphCanvas.style.cursor = nextId ? 'pointer' : 'default';
      if (nextId !== graphHoverId) { graphHoverId = nextId; drawGraph(); }
    });
    graphCanvas.addEventListener('mouseleave', () => {
      if (graphHoverId !== null) { graphHoverId = null; drawGraph(); }
    });
    graphCanvas.addEventListener('click',e=>{
      if(graphExpanded)return;const p=graphRelativePoint(e),world=graphToWorld(p.x,p.y);
      const n=graphNodes.find(n=>Math.hypot(n.x-world.x,n.y-world.y)<16/graphCamera.scale);
      if(n)loadGardenNote(n.id);
    });
    // 9. MODALS
    function openSearchModal() {
      document.getElementById('searchModal').classList.add('open');
      const input = document.getElementById('modalSearchInput');
      input.value = '';
      input.focus();
      renderSearchResults('');
    }
    function closeSearchModal() {
      document.getElementById('searchModal').classList.remove('open');
    }

    function renderSearchResults(q) {
      const res = document.getElementById('modalResults');
      const query = (q || '').trim().toLowerCase();
      const filtered = Object.values(vault).filter(n =>
        !query ||
        n.title.toLowerCase().includes(query) ||
        n.summary.toLowerCase().includes(query) ||
        n.folder.toLowerCase().includes(query) ||
        n.tags.some(t => t.toLowerCase().includes(query)) ||
        n.content.toLowerCase().includes(query)
      );
      res.replaceChildren();
      if (!filtered.length) {
        const msg = document.createElement('p');
        msg.style.cssText = 'padding:12px; color:var(--text-muted); font-size:12px; margin:0;';
        msg.textContent = 'No matching notes.';
        res.append(msg);
        return;
      }
      for (const n of filtered) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'search-result-btn';
        const title = document.createElement('span');
        title.style.cssText = 'display:block; font-weight:600; font-size:13px; font-family:var(--font-serif);';
        title.textContent = n.title;
        const meta = document.createElement('span');
        meta.style.cssText = 'display:block; font-size:11px; color:var(--text-muted); font-family:var(--font-mono); margin-top:2px;';
        meta.textContent = `${n.stage} · ${formatFolderLabel(n.folder)}`;
        btn.append(title, meta);
        btn.addEventListener('click', () => { closeSearchModal(); openNoteInGarden(n.id); });
        res.append(btn);
      }
    }

    let lightboxPreviousFocus = null;
    function openImageLightbox(src, alt) {
      const box = document.getElementById('imageLightbox');
      const img = document.getElementById('imageLightboxImg');
      const cap = document.getElementById('imageLightboxCaption');
      if (!box || !img) return;
      lightboxPreviousFocus = document.activeElement;
      img.src = src;
      img.alt = alt || '';
      if (cap) cap.textContent = alt || 'Image preview';
      box.hidden = false;
      document.getElementById('imageLightboxClose')?.focus();
    }
    function closeImageLightbox() {
      const box = document.getElementById('imageLightbox');
      if (!box || box.hidden) return;
      box.hidden = true;
      if (lightboxPreviousFocus && lightboxPreviousFocus.isConnected) lightboxPreviousFocus.focus();
    }
    function setupImageLightbox(container) {
      if (!container) return;
      container.querySelectorAll('img').forEach(img => {
        img.tabIndex = 0;
        img.setAttribute('role', 'button');
        img.title = 'Click to enlarge image';
        img.addEventListener('click', () => openImageLightbox(img.currentSrc || img.src, img.alt));
        img.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openImageLightbox(img.currentSrc || img.src, img.alt); }
        });
      });
    }

    document.getElementById('modalSearchInput')?.addEventListener('input', (e) => {
      renderSearchResults(e.target.value.toLowerCase());
    });

    function openSyncModal() {
      document.getElementById('syncModal').classList.add('open');
    }
    function closeSyncModal() {
      document.getElementById('syncModal').classList.remove('open');
    }

    // Hotkey: Cmd+K / Ctrl+K
    window.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        openSearchModal();
      }
      if (e.key === 'Escape') {
        closeImageLightbox();
        closeSearchModal();
        closeSyncModal();
      }
    });

    window.addEventListener('resize', () => {
      const canvas = document.getElementById('graphCanvas');
      if (canvas && canvas.parentElement) {
        initGraph();
      }
    });
    // Keep canvas drawing dimensions synchronised with responsive graph column.
    if (typeof ResizeObserver !== 'undefined') {
      const graphContainer = document.getElementById('graphCanvas');
      if (graphContainer) {
        let graphWidth = 0;
        new ResizeObserver(entries => {
          const width = Math.round(entries[0]?.contentRect.width || 0);
          if (width > 0 && width !== graphWidth) {
            graphWidth = width;
            if (document.getElementById('view-garden')?.classList.contains('active')) initGraph();
          }
        }).observe(graphContainer);
      }
    }


    // Boot
    window.onload = async function() {
      await GardenWidgets.initialize();
      const bootParams = new URLSearchParams(window.location.search);
      const hasNote = Boolean(bootParams.get('note'));
      const hasFilter = Boolean(bootParams.get('topic') || bootParams.get('stage') || bootParams.get('tag') || bootParams.get('q'));
      const rawView = bootParams.get('view');
      const initialView = (hasNote || rawView === 'garden' || hasFilter) ? 'garden' : (['about', 'now'].includes(rawView) ? rawView : 'home');
      const initialMode = hasNote ? 'reader' : 'index';
      switchView(initialView, false, { mode: initialMode });
      fetchBioMarkdown();
      fetchNowMarkdown();
      fetchAllGardenNotes();
      if (bootParams.get('knowledge') === '1') {
        toggleTeddyChat();
        askTeddyPrompt('Open private Knowledge');
      }
    };
