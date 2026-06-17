// BigQuery Release Radar client-side logic

document.addEventListener('DOMContentLoaded', () => {
  // Application State
  let releases = [];
  let selectedRelease = null;
  let activeCategory = 'all';
  let searchQuery = '';

  // DOM Elements
  const btnRefresh = document.getElementById('btn-refresh');
  const iconRefresh = btnRefresh.querySelector('svg');
  const searchInput = document.getElementById('search-input');
  const categoryTabs = document.querySelectorAll('.category-tab');
  const releasesList = document.getElementById('releases-list');
  const detailPanel = document.getElementById('detail-panel');
  const emptyState = document.getElementById('empty-state');
  const selectedContent = document.getElementById('selected-content');
  
  // Detail Panel Elements
  const detailBadge = document.getElementById('detail-badge');
  const detailDate = document.getElementById('detail-date');
  const detailTitle = document.getElementById('detail-title');
  const detailDocLink = document.getElementById('detail-doc-link');
  const btnDraftTweet = document.getElementById('btn-draft-tweet');
  const detailBody = document.getElementById('detail-body');

  // Dialog Elements
  const tweetDialog = document.getElementById('tweet-dialog');
  const btnCloseDialog = document.getElementById('btn-close-dialog');
  const btnCancelDialog = document.getElementById('btn-cancel-dialog');
  const btnPostTwitter = document.getElementById('btn-post-twitter');
  const tweetTextarea = document.getElementById('tweet-textarea');
  const charCounter = document.getElementById('char-counter');
  const mockTweetText = document.getElementById('mock-tweet-text');
  const templateButtons = document.querySelectorAll('.btn-template');

  // Load Initial Data
  fetchReleases();

  // Event Listeners
  btnRefresh.addEventListener('click', fetchReleases);
  
  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value.toLowerCase().trim();
    renderFilteredReleases();
  });

  categoryTabs.forEach(tab => {
    tab.addEventListener('click', (e) => {
      categoryTabs.forEach(t => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      activeCategory = tab.dataset.category;
      renderFilteredReleases();
    });
  });

  // Modal Dialog Open/Close Setup
  btnDraftTweet.addEventListener('click', () => {
    if (!selectedRelease) return;
    
    // Set default values in dialog
    resetTemplates();
    setTweetContent(selectedRelease.default_tweet);
    
    // Show Modal
    tweetDialog.showModal();
  });

  // Dialog Close via Buttons (using close buttons)
  [btnCloseDialog, btnCancelDialog].forEach(btn => {
    btn.addEventListener('click', () => {
      tweetDialog.close();
    });
  });

  // Light-dismiss Fallback for unsupported browsers (e.g. Safari)
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    tweetDialog.addEventListener('click', (event) => {
      // Ignore click events triggered on child elements of the dialog
      if (event.target !== tweetDialog) return;

      const rect = tweetDialog.getBoundingClientRect();
      const isInsideContent = (
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width
      );

      if (!isInsideContent) {
        tweetDialog.close();
      }
    });
  }

  // Live text counter & Mock Tweet sync
  tweetTextarea.addEventListener('input', (e) => {
    const text = e.target.value;
    updateTweetStats(text);
  });

  // Template buttons
  templateButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      templateButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      applyTweetTemplate(btn.dataset.template);
    });
  });

  // Web Intent Execution
  btnPostTwitter.addEventListener('click', () => {
    const text = tweetTextarea.value.trim();
    if (!text) return;
    
    const intentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(intentUrl, '_blank', 'noopener,noreferrer');
  });

  // API Call: Fetch data
  async function fetchReleases() {
    // Show loading state
    iconRefresh.classList.add('spinning');
    btnRefresh.disabled = true;
    
    releasesList.innerHTML = `
      <div class="skeleton-loader">
        <div class="skeleton-card"></div>
        <div class="skeleton-card"></div>
        <div class="skeleton-card"></div>
      </div>
    `;

    try {
      const response = await fetch('/api/releases');
      if (!response.ok) throw new Error('Network response was not ok');
      const data = await response.json();
      
      if (data.status === 'success') {
        releases = data.releases;
        renderFilteredReleases();
      } else {
        showErrorMessage(data.message || 'Failed to fetch release notes.');
      }
    } catch (error) {
      console.error('Error fetching release notes:', error);
      showErrorMessage('Error connecting to Server API. Please verify the Flask backend is running.');
    } finally {
      iconRefresh.classList.remove('spinning');
      btnRefresh.disabled = false;
    }
  }

  // Render cards
  function renderFilteredReleases() {
    releasesList.innerHTML = '';
    
    const filtered = releases.filter(item => {
      const matchesCategory = activeCategory === 'all' || item.type === activeCategory;
      const matchesSearch = item.title.toLowerCase().includes(searchQuery) || 
                            item.plain_text.toLowerCase().includes(searchQuery);
      return matchesCategory && matchesSearch;
    });

    if (filtered.length === 0) {
      releasesList.innerHTML = `
        <div class="empty-state" style="padding: 2rem 0;">
          <p style="color: var(--color-text-muted);">No release notes found.</p>
        </div>
      `;
      return;
    }

    filtered.forEach(item => {
      const card = document.createElement('div');
      card.className = `release-card ${selectedRelease && selectedRelease.id === item.id ? 'selected' : ''}`;
      card.id = `card-${item.id.replace(/[^a-zA-Z0-9]/g, '_')}`;
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      
      const badgeClass = item.type.toLowerCase();
      
      card.innerHTML = `
        <div class="card-meta">
          <span class="type-badge ${badgeClass}">${item.type}</span>
          <span class="card-date">${item.date}</span>
        </div>
        <h3>${escapeHTML(item.title)}</h3>
        <div class="card-excerpt">${escapeHTML(truncateString(item.plain_text, 140))}</div>
      `;

      card.addEventListener('click', () => selectRelease(item));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectRelease(item);
        }
      });

      releasesList.appendChild(card);
    });

    // Auto-select the first card if none selected and elements exist
    if (!selectedRelease && filtered.length > 0) {
      selectRelease(filtered[0]);
    } else if (selectedRelease) {
      // Maintain selection state or reset if no longer matches search
      const stillExists = filtered.some(item => item.id === selectedRelease.id);
      if (!stillExists) {
        resetSelection();
      }
    }
  }

  // Selection Handler
  function selectRelease(item) {
    selectedRelease = item;
    
    // Highlight active card
    document.querySelectorAll('.release-card').forEach(card => card.classList.remove('selected'));
    const selectedCard = document.getElementById(`card-${item.id.replace(/[^a-zA-Z0-9]/g, '_')}`);
    if (selectedCard) selectedCard.classList.add('selected');

    // Populate Details
    detailBadge.className = `type-badge ${item.type.toLowerCase()}`;
    detailBadge.textContent = item.type;
    detailDate.textContent = item.date;
    detailTitle.textContent = item.title;
    detailDocLink.href = item.link;
    detailBody.innerHTML = item.content; // Directly inject safe content HTML from Google RSS feed

    // Reveal container
    emptyState.classList.add('hidden');
    selectedContent.classList.remove('hidden');
  }

  function resetSelection() {
    selectedRelease = null;
    emptyState.classList.remove('hidden');
    selectedContent.classList.add('hidden');
  }

  // Error boundary handler
  function showErrorMessage(message) {
    releasesList.innerHTML = `
      <div class="empty-state" style="padding: 2rem 0; color: #f87171;">
        <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="2" style="margin-bottom: 0.5rem;">
          <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        <p>${escapeHTML(message)}</p>
        <button class="btn btn-secondary" style="margin-top: 1rem;" onclick="location.reload()">Reload Window</button>
      </div>
    `;
  }

  // Tweet Formatting & Live Preview Logic
  function setTweetContent(text) {
    tweetTextarea.value = text;
    updateTweetStats(text);
  }

  function updateTweetStats(text) {
    const textLen = text.length;
    const remaining = 280 - textLen;
    charCounter.textContent = remaining;

    // Enforce limits and highlight warning states
    charCounter.className = 'char-counter';
    if (remaining < 0) {
      charCounter.classList.add('danger');
      btnPostTwitter.disabled = true;
    } else if (remaining <= 40) {
      charCounter.classList.add('warning');
      btnPostTwitter.disabled = false;
    } else {
      btnPostTwitter.disabled = false;
    }

    // Update Live Mock View
    mockTweetText.innerHTML = linkifyTweet(escapeHTML(text));
  }

  function resetTemplates() {
    templateButtons.forEach(btn => {
      if (btn.dataset.template === 'default') {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  function applyTweetTemplate(type) {
    if (!selectedRelease) return;

    const dateStr = selectedRelease.date;
    const titleStr = selectedRelease.title;
    
    // Create clean plain text summary
    let cleanSummary = selectedRelease.plain_text
      .replace(/Feature:|Changed:|Deprecated:|Fixed:/g, '')
      .trim();
    
    // Truncate based on template text budgets
    let text = '';
    
    switch (type) {
      case 'announcement':
        const announcementExcerpt = truncateString(cleanSummary, 120);
        text = `📣 Big Update! ${titleStr} is now live in #GoogleCloud #BigQuery.\n\nKey changes:\n${announcementExcerpt}`;
        break;
        
      case 'insight':
        const insightExcerpt = truncateString(cleanSummary, 110);
        text = `💡 Quick insight on the latest #BigQuery release: "${titleStr}".\n\nHow it impacts you:\n${insightExcerpt}`;
        break;
        
      case 'technical':
        const techExcerpt = truncateString(cleanSummary, 130);
        text = `🛠️ Technical Details on BigQuery's latest updates (${dateStr}):\n\n📌 Title: ${titleStr}\n\n🔍 Details:\n${techExcerpt}`;
        break;
        
      case 'default':
      default:
        text = selectedRelease.default_tweet;
        break;
    }
    
    // Add default link
    // Avoid double spaces and clean output formatting
    text = text.trim();
    if (selectedRelease.link) {
      text += `\n\n🔗 Read details: ${selectedRelease.link}`;
    }
    
    setTweetContent(text);
  }

  // Utility Functions
  function truncateString(str, num) {
    if (str.length <= num) return str;
    return str.slice(0, num) + '...';
  }

  function escapeHTML(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function linkifyTweet(text) {
    // Colors hashtags and links inside the X live preview to feel premium and responsive
    return text
      .replace(/(#[a-zA-Z0-9_]+)/g, '<span style="color: #1d9bf0;">$1</span>')
      .replace(/(https?:\/\/[^\s]+)/g, '<span style="color: #1d9bf0; cursor: pointer;">$1</span>');
  }
});
