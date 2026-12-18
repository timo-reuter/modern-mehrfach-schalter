/**
 * Modern Mehrfach-Schalter for Home Assistant (v1.1)
 * Design-System passend zur modern-temp-card & modern-mehrfach-dimm-schalter:
 * - Hero-Zeile mit großer Aktiv-Anzeige (z. B. 2 / 4), Status-Pill & 3 KPI-Kacheln (Aktiv, Aus, Letzte)
 * - Flexibel für 1 bis 6 Schalter (switch.*, input_boolean.*, light.*, fan.*)
 * - Automatisches Raster je nach Anzahl (1 = Einzelkachel, 2 = 2 Spalten, 3 = 3 Spalten, 4 = 2×2, 5–6 = 3×2)
 * - Echte "seit HH:MM"-Zeiten über Home Assistant last_changed
 * - Master-Steuerung ("Alle aus / Alle an") automatisch ab 2 Schaltern
 * - Ambient-Glow, Dark-/Light-Mode-Support, Live-Konfigurator + YAML-Export + HA UI Card Editor
 */

const ACCENT_SWATCHES = [
  '#f97316', // Orange (wie im Screenshot)
  '#10b981', // Smaragd
  '#3b82f6', // Blau
  '#f59e0b', // Bernstein
  '#8b5cf6', // Violett
  '#06b6d4'  // Cyan
];

class ModernMehrfachSchalter extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = {};
    this._hass = null;
    this._settingsOpen = false;
    this._structKey = '';
    this._uid = 'mms-' + Math.random().toString(36).slice(2, 9);
  }

  static getStubConfig(hass) {
    let found = [];
    if (hass && hass.states) {
      found = Object.keys(hass.states)
        .filter((eid) => eid.startsWith('switch.') || eid.startsWith('input_boolean.'))
        .slice(0, 4);
    }
    const entities = found.length > 0
      ? found.map((eid, i) => ({
          entity: eid,
          name: hass?.states[eid]?.attributes?.friendly_name || `Schalter ${i + 1}`,
          icon: 'mdi:power'
        }))
      : [
          { entity: 'switch.stehlampe', name: 'Stehlampe', icon: 'mdi:floor-lamp' },
          { entity: 'switch.tv_sound', name: 'TV & Sound', icon: 'mdi:television' },
          { entity: 'switch.leselampe', name: 'Leselampe', icon: 'mdi:lightbulb-outline' },
          { entity: 'switch.steckdose_sofa', name: 'Steckdose Sofa', icon: 'mdi:power-socket-eu' }
        ];

    return {
      title: 'Wohnzimmer',
      subtitle: '',
      accent_color: '#f97316',
      layout: 'grid',
      show_master: true,
      show_header: true,
      show_hero: true,
      show_footer: true,
      compact: false,
      entities
    };
  }

  static getConfigElement() {
    return document.createElement('modern-mehrfach-schalter-editor');
  }

  setConfig(config) {
    if (!config) {
      throw new Error('Ungültige Kartenkonfiguration.');
    }

    const rawEntities = Array.isArray(config.entities) ? config.entities : [];
    const entities = rawEntities
      .slice(0, 6)
      .map((item) => {
        if (typeof item === 'string') {
          return { entity: item.trim(), name: '', icon: '' };
        }
        return {
          entity: String(item.entity || '').trim(),
          name: String(item.name || '').trim(),
          icon: String(item.icon || '').trim()
        };
      })
      .filter((item) => item.entity.length > 0);

    if (entities.length === 0) {
      throw new Error('Bitte zwischen 1 und 6 Entitäten unter "entities" angeben.');
    }

    this._config = {
      title: config.title !== undefined ? String(config.title) : 'Schalter',
      subtitle: config.subtitle !== undefined ? String(config.subtitle) : '',
      accent_color: config.accent_color || '#f97316',
      layout: config.layout === 'list' ? 'list' : 'grid',
      show_master: config.show_master !== false,
      show_header: config.show_header !== false,
      show_hero: config.show_hero !== false,
      show_footer: config.show_footer !== false,
      compact: config.compact === true,
      entities
    };

    const nextStructKey = JSON.stringify({
      entities: this._config.entities,
      layout: this._config.layout,
      show_master: this._config.show_master,
      show_header: this._config.show_header,
      show_hero: this._config.show_hero,
      show_footer: this._config.show_footer,
      compact: this._config.compact
    });

    if (nextStructKey !== this._structKey) {
      this._structKey = nextStructKey;
      this._renderSkeleton();
    }

    if (this._hass) {
      this._updateState();
    }
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config.entities || !this._structKey) return;
    this._updateState();
  }

  getCardSize() {
    const n = this._config.entities?.length || 1;
    let size = this._config.show_hero ? 3 : 2;
    if (this._config.layout === 'list') size += Math.max(1, n - 1);
    else if (n > 3) size += 1;
    return size;
  }

  getGridOptions() {
    return {
      columns: 'full',
      min_columns: 6
    };
  }

  _esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  _hexToRgb(hex) {
    const clean = String(hex || '#f97316').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const num = parseInt(full, 16);
    if (!Number.isFinite(num)) return { r: 249, g: 115, b: 22 };
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }

  _rgbCss(rgb, alpha = 1) {
    return alpha >= 1
      ? `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`
      : `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
  }

  _getGridCols(count) {
    if (this._config.layout === 'list' || count === 1) return 1;
    if (count === 2 || count === 4) return 2;
    return 3; // 3, 5, 6
  }

  _getLayoutBadgeText(count) {
    if (this._config.layout === 'list') return `Liste · ${count}`;
    if (count === 1) return 'Einzel · 1×1';
    if (count === 2) return 'Grid · 2×1';
    if (count === 3) return 'Grid · 3×1';
    if (count === 4) return 'Grid · 2×2';
    return `Grid · 3×2`;
  }

  _formatTime(isoString) {
    if (!isoString) return '';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  }

  _getEntityInfo(item) {
    const stateObj = this._hass?.states?.[item.entity];
    if (!stateObj) {
      return {
        entity: item.entity,
        name: item.name || item.entity,
        icon: item.icon || 'mdi:power',
        on: false,
        unavailable: true,
        lastChangedTs: 0,
        stateText: 'Nicht verfügbar'
      };
    }

    const unavailable = stateObj.state === 'unavailable' || stateObj.state === 'unknown';
    const on = stateObj.state === 'on';
    const fallbackIcon = stateObj.attributes?.icon || this._defaultIconForDomain(item.entity);
    const lastChanged = stateObj.last_changed || '';
    const lastChangedTs = lastChanged ? new Date(lastChanged).getTime() : 0;
    const since = on ? this._formatTime(lastChanged) : '';

    return {
      entity: item.entity,
      name: item.name || stateObj.attributes?.friendly_name || item.entity,
      icon: item.icon || fallbackIcon,
      on,
      unavailable,
      lastChangedTs,
      stateText: unavailable ? 'Nicht verfügbar' : on ? (since ? `Ein · seit ${since}` : 'Ein') : 'Aus'
    };
  }

  _defaultIconForDomain(entityId) {
    const domain = entityId.split('.')[0];
    if (domain === 'light') return 'mdi:lightbulb-outline';
    if (domain === 'fan') return 'mdi:fan';
    if (domain === 'input_boolean') return 'mdi:toggle-switch-outline';
    return 'mdi:power-socket-eu';
  }

  _toggleEntity(entityId) {
    if (!this._hass) return;
    const domain = entityId.split('.')[0] || 'homeassistant';
    const serviceDomain = ['switch', 'light', 'fan', 'input_boolean'].includes(domain) ? domain : 'homeassistant';
    this._hass.callService(serviceDomain, 'toggle', { entity_id: entityId });
  }

  _setAll(turnOn) {
    if (!this._hass) return;
    const action = turnOn ? 'turn_on' : 'turn_off';
    const byDomain = {};

    this._config.entities.forEach((item) => {
      const stateObj = this._hass.states?.[item.entity];
      if (!stateObj || stateObj.state === 'unavailable' || stateObj.state === 'unknown') return;
      const domain = item.entity.split('.')[0] || 'homeassistant';
      if (!byDomain[domain]) byDomain[domain] = [];
      byDomain[domain].push(item.entity);
    });

    Object.entries(byDomain).forEach(([domain, ids]) => {
      const serviceDomain = ['switch', 'light', 'fan', 'input_boolean'].includes(domain) ? domain : 'homeassistant';
      this._hass.callService(serviceDomain, action, { entity_id: ids });
    });
  }

  _renderSkeleton() {
    const count = this._config.entities.length;
    const cols = this._getGridCols(count);
    const showMaster = this._config.show_master && count >= 2;
    const rgb = this._hexToRgb(this._config.accent_color);

    const headerHtml = this._config.show_header
      ? `
        <div class="top-row">
          <div class="identity">
            <div class="icon-badge" id="${this._uid}-header-badge">
              <ha-icon icon="mdi:power"></ha-icon>
            </div>
            <div class="title-stack">
              <span class="card-title" id="${this._uid}-title">${this._esc(this._config.title)}</span>
              <span class="card-subtitle" id="${this._uid}-subtitle">${this._esc(this._config.subtitle || `${count} Schalter · einzeln und gemeinsam`)}</span>
            </div>
          </div>

          <div class="controls">
            ${showMaster ? `
              <div class="master-tabs">
                <button class="master-btn" id="${this._uid}-all-off">Alle aus</button>
                <button class="master-btn" id="${this._uid}-all-on">Alle an</button>
              </div>
            ` : ''}
            <button class="gear-btn" id="${this._uid}-gear" title="Design & YAML anpassen">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="3"></circle>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
              </svg>
            </button>
          </div>
        </div>
      `
      : '';

    const heroHtml = this._config.show_hero
      ? `
        <div class="hero-row">
          <div class="current-block">
            <div class="hero-count" id="${this._uid}-hero-count">
              0<span class="hero-total"> / ${count}</span>
            </div>
            <div class="status-pill">
              <span class="status-dot" id="${this._uid}-status-dot"></span>
              <span id="${this._uid}-status-text">Alle ausgeschaltet</span>
            </div>
          </div>

          <div class="kpi-cards">
            <div class="kpi-box">
              <div class="kpi-head">
                <span>Aktiv</span>
                <span class="kpi-dot" id="${this._uid}-kpi-dot-on"></span>
              </div>
              <div class="kpi-val" id="${this._uid}-kpi-on">0 / ${count}</div>
              <div class="kpi-sub">Eingeschaltet</div>
            </div>
            <div class="kpi-box">
              <div class="kpi-head">
                <span>Aus</span>
                <span class="kpi-dot" id="${this._uid}-kpi-dot-off"></span>
              </div>
              <div class="kpi-val" id="${this._uid}-kpi-off">${count}</div>
              <div class="kpi-sub">Standby / Aus</div>
            </div>
            <div class="kpi-box">
              <div class="kpi-head">
                <span>Letzte</span>
                <span class="kpi-dot" id="${this._uid}-kpi-dot-last"></span>
              </div>
              <div class="kpi-val kpi-val-text" id="${this._uid}-kpi-last">–</div>
              <div class="kpi-sub" id="${this._uid}-kpi-last-sub">geschaltet</div>
            </div>
          </div>
        </div>
      `
      : '';

    const footerHtml = this._config.show_footer
      ? `
        <div class="footer-bar">
          <span>Kachel oder Schalter tippen: Ein/Aus · Layout passt sich automatisch an 1–6 Schalter an</span>
          <span class="layout-badge">${this._getLayoutBadgeText(count)}</span>
        </div>
      `
      : '';

    const tilesHtml = this._config.entities
      .map(
        (item, i) => `
        <button class="sw-tile ${this._config.layout === 'list' ? 'list-row' : ''} ${this._config.compact ? 'compact' : ''}" id="${this._uid}-tile-${i}" data-idx="${i}">
          <div class="sw-icon-wrap" id="${this._uid}-icon-wrap-${i}">
            <ha-icon id="${this._uid}-icon-${i}" icon="${this._esc(item.icon || 'mdi:power')}"></ha-icon>
          </div>
          <div class="sw-meta">
            <span class="sw-name" id="${this._uid}-name-${i}">${this._esc(item.name || item.entity)}</span>
            <span class="sw-sub" id="${this._uid}-sub-${i}">Aus</span>
          </div>
          <div class="sw-toggle" id="${this._uid}-toggle-${i}">
            <span class="sw-thumb"></span>
          </div>
        </button>
      `
      )
      .join('');

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          --mms-bg: var(--ha-card-background, var(--card-background-color, #18191c));
          --mms-surface: var(--secondary-background-color, rgba(255, 255, 255, 0.035));
          --mms-surface-hover: rgba(127, 127, 127, 0.14);
          --mms-border: var(--divider-color, rgba(255, 255, 255, 0.08));
          --mms-text: var(--primary-text-color, #f3f4f6);
          --mms-muted: var(--secondary-text-color, #9ca3af);
          --mms-radius: var(--ha-card-border-radius, 18px);
          --mms-accent: ${this._rgbCss(rgb)};
        }

        ha-card {
          background: var(--mms-bg);
          color: var(--mms-text);
          border-radius: var(--mms-radius);
          border: 1px solid var(--mms-border);
          padding: 20px 24px 16px 24px;
          box-sizing: border-box;
          font-family: var(--paper-font-body1_-_font-family, system-ui, -apple-system, sans-serif);
          position: relative;
          overflow: hidden;
        }

        .ambient-glow {
          position: absolute;
          top: -70px;
          left: -50px;
          width: 280px;
          height: 210px;
          border-radius: 50%;
          background: var(--mms-accent);
          opacity: 0;
          filter: blur(58px);
          pointer-events: none;
          transition: opacity 0.35s ease, background 0.35s ease;
        }

        .top-row {
          position: relative;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
        }

        .identity {
          display: flex;
          align-items: center;
          gap: 13px;
        }

        .icon-badge {
          width: 42px;
          height: 42px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: var(--mms-surface);
          border: 1px solid var(--mms-border);
          color: var(--mms-muted);
          flex-shrink: 0;
          transition: all 0.25s ease;
          --mdc-icon-size: 20px;
        }

        .title-stack {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .card-title {
          font-size: 1.08rem;
          font-weight: 700;
          letter-spacing: -0.01em;
          color: var(--mms-text);
        }

        .card-subtitle {
          font-size: 0.78rem;
          color: var(--mms-muted);
        }

        .controls {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .master-tabs {
          display: inline-flex;
          background: rgba(0, 0, 0, 0.22);
          border: 1px solid var(--mms-border);
          border-radius: 11px;
          padding: 3px;
          gap: 2px;
        }

        .master-btn {
          appearance: none;
          border: none;
          background: transparent;
          color: var(--mms-muted);
          font-size: 0.76rem;
          font-weight: 600;
          padding: 5px 11px;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.18s ease;
        }

        .master-btn:hover {
          color: var(--mms-text);
          background: var(--mms-surface-hover);
        }

        .master-btn.active {
          background: var(--mms-accent);
          color: #ffffff;
        }

        .gear-btn {
          appearance: none;
          border: 1px solid var(--mms-border);
          background: rgba(0, 0, 0, 0.22);
          color: var(--mms-muted);
          width: 32px;
          height: 32px;
          border-radius: 10px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .gear-btn:hover,
        .gear-btn.active {
          color: var(--mms-text);
          border-color: var(--mms-accent);
        }

        .hero-row {
          position: relative;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          margin-top: 16px;
          flex-wrap: wrap;
        }

        .current-block {
          display: flex;
          align-items: center;
          gap: 14px;
          flex-wrap: wrap;
        }

        .hero-count {
          font-size: 2.5rem;
          font-weight: 700;
          line-height: 1;
          letter-spacing: -0.03em;
          font-variant-numeric: tabular-nums;
          color: var(--mms-accent);
          transition: color 0.3s ease;
        }

        .hero-total {
          font-size: 1.35rem;
          font-weight: 500;
          color: var(--mms-muted);
        }

        .status-pill {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 5px 12px;
          border-radius: 999px;
          background: var(--mms-surface);
          border: 1px solid var(--mms-border);
          font-size: 0.78rem;
          font-weight: 600;
          color: var(--mms-text);
        }

        .status-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #6b7280;
          flex-shrink: 0;
        }

        .kpi-cards {
          display: flex;
          align-items: stretch;
          gap: 10px;
          flex-wrap: nowrap;
        }

        .kpi-box {
          flex: 1 1 0;
          min-width: 0;
          background: var(--mms-surface);
          border: 1px solid var(--mms-border);
          border-radius: 12px;
          padding: 10px 14px;
          display: flex;
          flex-direction: column;
          gap: 3px;
        }

        .kpi-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          font-size: 0.73rem;
          color: var(--mms-muted);
        }

        .kpi-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #6b7280;
          flex-shrink: 0;
        }

        .kpi-val {
          font-size: 1.06rem;
          font-weight: 700;
          color: var(--mms-text);
          font-variant-numeric: tabular-nums;
          line-height: 1.25;
        }

        .kpi-val-text {
          font-size: 0.98rem;
          max-width: 120px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .kpi-sub {
          font-size: 0.7rem;
          color: var(--mms-muted);
        }

        .sw-grid {
          position: relative;
          margin-top: 16px;
          display: grid;
          grid-template-columns: repeat(${cols}, minmax(0, 1fr));
          gap: 10px;
        }

        @media (max-width: 560px) {
          .sw-grid {
            grid-template-columns: ${this._config.layout === 'list' || count === 1 ? '1fr' : 'repeat(2, minmax(0, 1fr))'};
          }
          ha-card {
            padding: 16px 16px 14px 16px;
          }
        }

        .sw-tile {
          appearance: none;
          text-align: left;
          background: var(--mms-surface);
          border: 1px solid var(--mms-border);
          border-radius: 14px;
          padding: 13px 14px;
          display: flex;
          align-items: center;
          gap: 12px;
          cursor: pointer;
          color: var(--mms-text);
          transition: all 0.2s ease;
          width: 100%;
          box-sizing: border-box;
        }

        .sw-tile.compact {
          padding: 9px 12px;
          gap: 10px;
        }

        .sw-tile:hover {
          background: var(--mms-surface-hover);
        }

        .sw-tile:active {
          transform: scale(0.985);
        }

        .sw-tile.unavailable {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .sw-icon-wrap {
          width: 38px;
          height: 38px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(127, 127, 127, 0.12);
          border: 1px solid var(--mms-border);
          color: var(--mms-muted);
          flex-shrink: 0;
          transition: all 0.22s ease;
          --mdc-icon-size: 19px;
        }

        .sw-tile.compact .sw-icon-wrap {
          width: 32px;
          height: 32px;
          --mdc-icon-size: 17px;
        }

        .sw-meta {
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
          flex: 1;
        }

        .sw-name {
          font-size: 0.91rem;
          font-weight: 600;
          color: var(--mms-text);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .sw-sub {
          font-size: 0.74rem;
          color: var(--mms-muted);
          font-variant-numeric: tabular-nums;
        }

        .sw-toggle {
          width: 40px;
          height: 22px;
          border-radius: 999px;
          background: rgba(127, 127, 127, 0.28);
          position: relative;
          flex-shrink: 0;
          transition: background 0.22s ease;
        }

        .sw-thumb {
          position: absolute;
          top: 3px;
          left: 3px;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: #ffffff;
          box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
          transition: transform 0.22s ease;
        }

        .sw-tile.is-on .sw-toggle {
          background: var(--mms-accent);
        }

        .sw-tile.is-on .sw-thumb {
          transform: translateX(18px);
        }

        .footer-bar {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-top: 14px;
          padding-top: 12px;
          border-top: 1px solid var(--mms-border);
          font-size: 0.72rem;
          color: var(--mms-muted);
          flex-wrap: wrap;
        }

        .layout-badge {
          padding: 3px 10px;
          border-radius: 999px;
          background: var(--mms-surface);
          border: 1px solid var(--mms-border);
          color: var(--mms-muted);
          font-size: 0.71rem;
          font-weight: 600;
          white-space: nowrap;
        }

        .settings-panel {
          display: none;
          position: relative;
          margin-top: 12px;
          padding: 12px;
          border-radius: 12px;
          background: var(--mms-surface);
          border: 1px solid var(--mms-border);
        }

        .settings-panel.open {
          display: block;
        }

        .settings-title {
          font-size: 0.8rem;
          font-weight: 600;
          margin-bottom: 10px;
        }

        .settings-grid {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          align-items: center;
          font-size: 0.78rem;
          color: var(--mms-muted);
        }

        .swatches {
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }

        .swatch-btn {
          width: 19px;
          height: 19px;
          border-radius: 50%;
          border: 2px solid rgba(127, 127, 127, 0.35);
          cursor: pointer;
          padding: 0;
        }

        .settings-actions {
          margin-top: 10px;
        }

        .mini-btn {
          background: var(--mms-accent);
          border: none;
          color: #ffffff;
          border-radius: 8px;
          padding: 6px 12px;
          font-size: 0.76rem;
          font-weight: 600;
          cursor: pointer;
        }
      </style>

      <ha-card>
        <div class="ambient-glow" id="${this._uid}-ambient"></div>
        ${headerHtml}
        ${heroHtml}
        <div class="sw-grid">${tilesHtml}</div>
        ${footerHtml}
        <div class="settings-panel" id="${this._uid}-settings"></div>
      </ha-card>
    `;

    this._bindEvents();
  }

  _bindEvents() {
    this.shadowRoot.getElementById(`${this._uid}-all-on`)?.addEventListener('click', () => this._setAll(true));
    this.shadowRoot.getElementById(`${this._uid}-all-off`)?.addEventListener('click', () => this._setAll(false));

    this.shadowRoot.getElementById(`${this._uid}-gear`)?.addEventListener('click', () => {
      this._settingsOpen = !this._settingsOpen;
      this.shadowRoot.getElementById(`${this._uid}-gear`).classList.toggle('active', this._settingsOpen);
      this.shadowRoot.getElementById(`${this._uid}-settings`).classList.toggle('open', this._settingsOpen);
      if (this._settingsOpen) this._renderSettingsPanel();
    });

    this.shadowRoot.querySelectorAll('.sw-tile').forEach((tile) => {
      tile.addEventListener('click', () => {
        if (tile.classList.contains('unavailable')) return;
        const idx = Number(tile.getAttribute('data-idx'));
        const item = this._config.entities[idx];
        if (item) this._toggleEntity(item.entity);
      });
    });
  }

  _updateState() {
    if (!this._hass) return;
    const rgb = this._hexToRgb(this._config.accent_color);
    const infos = this._config.entities.map((item) => this._getEntityInfo(item));
    const activeCount = infos.filter((i) => i.on).length;
    const total = infos.length;
    const offCount = total - activeCount;

    const lastChangedInfo = infos
      .filter((i) => i.lastChangedTs > 0)
      .sort((a, b) => b.lastChangedTs - a.lastChangedTs)[0] || null;

    const ambient = this.shadowRoot.getElementById(`${this._uid}-ambient`);
    if (ambient) {
      ambient.style.background = this._rgbCss(rgb);
      ambient.style.opacity = activeCount > 0 ? (0.05 + (activeCount / total) * 0.09).toFixed(3) : '0';
    }

    const badge = this.shadowRoot.getElementById(`${this._uid}-header-badge`);
    if (badge) {
      if (activeCount > 0) {
        badge.style.color = this._rgbCss(rgb);
        badge.style.borderColor = this._rgbCss(rgb, 0.5);
        badge.style.background = this._rgbCss(rgb, 0.14);
      } else {
        badge.style.color = 'var(--mms-muted)';
        badge.style.borderColor = 'var(--mms-border)';
        badge.style.background = 'var(--mms-surface)';
      }
    }

    const titleEl = this.shadowRoot.getElementById(`${this._uid}-title`);
    const subEl = this.shadowRoot.getElementById(`${this._uid}-subtitle`);
    if (titleEl) titleEl.textContent = this._config.title;
    if (subEl) {
      subEl.textContent = this._config.subtitle
        ? this._config.subtitle
        : `${total} Schalter · einzeln und gemeinsam`;
    }

    const allOnBtn = this.shadowRoot.getElementById(`${this._uid}-all-on`);
    const allOffBtn = this.shadowRoot.getElementById(`${this._uid}-all-off`);
    if (allOnBtn && allOffBtn) {
      allOnBtn.classList.toggle('active', activeCount === total && total > 0);
      allOffBtn.classList.toggle('active', activeCount === 0);
    }

    const heroCount = this.shadowRoot.getElementById(`${this._uid}-hero-count`);
    const statusDot = this.shadowRoot.getElementById(`${this._uid}-status-dot`);
    const statusText = this.shadowRoot.getElementById(`${this._uid}-status-text`);
    const kpiOn = this.shadowRoot.getElementById(`${this._uid}-kpi-on`);
    const kpiDotOn = this.shadowRoot.getElementById(`${this._uid}-kpi-dot-on`);
    const kpiOff = this.shadowRoot.getElementById(`${this._uid}-kpi-off`);
    const kpiLast = this.shadowRoot.getElementById(`${this._uid}-kpi-last`);
    const kpiDotLast = this.shadowRoot.getElementById(`${this._uid}-kpi-dot-last`);
    const kpiLastSub = this.shadowRoot.getElementById(`${this._uid}-kpi-last-sub`);

    if (heroCount) {
      heroCount.innerHTML = `${activeCount}<span class="hero-total"> / ${total}</span>`;
      heroCount.style.color = activeCount > 0 ? this._rgbCss(rgb) : 'var(--mms-muted)';
    }
    if (statusDot) {
      statusDot.style.background = activeCount > 0 ? this._rgbCss(rgb) : '#6b7280';
      statusDot.style.boxShadow = activeCount > 0 ? `0 0 8px ${this._rgbCss(rgb, 0.75)}` : 'none';
    }
    if (statusText) {
      statusText.textContent = activeCount > 0 ? `${activeCount} von ${total} eingeschaltet` : 'Alle ausgeschaltet';
    }
    if (kpiOn) kpiOn.textContent = `${activeCount} / ${total}`;
    if (kpiDotOn) kpiDotOn.style.background = activeCount > 0 ? this._rgbCss(rgb) : '#6b7280';
    if (kpiOff) kpiOff.textContent = String(offCount);
    if (kpiLast && lastChangedInfo) {
      kpiLast.textContent = lastChangedInfo.name;
      if (kpiDotLast) kpiDotLast.style.background = lastChangedInfo.on ? this._rgbCss(rgb) : '#6b7280';
      if (kpiLastSub) kpiLastSub.textContent = lastChangedInfo.on ? 'geschaltet' : 'ausgeschaltet';
    }

    infos.forEach((info, i) => {
      const tile = this.shadowRoot.getElementById(`${this._uid}-tile-${i}`);
      const iconWrap = this.shadowRoot.getElementById(`${this._uid}-icon-wrap-${i}`);
      const iconEl = this.shadowRoot.getElementById(`${this._uid}-icon-${i}`);
      const nameEl = this.shadowRoot.getElementById(`${this._uid}-name-${i}`);
      const subTile = this.shadowRoot.getElementById(`${this._uid}-sub-${i}`);
      if (!tile) return;

      tile.classList.toggle('is-on', info.on && !info.unavailable);
      tile.classList.toggle('unavailable', info.unavailable);
      if (iconEl) iconEl.setAttribute('icon', info.icon);
      if (nameEl) nameEl.textContent = info.name;
      if (subTile) subTile.textContent = info.stateText;

      if (info.on && !info.unavailable) {
        tile.style.borderColor = this._rgbCss(rgb, 0.45);
        tile.style.background = this._rgbCss(rgb, 0.08);
        iconWrap.style.color = this._rgbCss(rgb);
        iconWrap.style.borderColor = this._rgbCss(rgb, 0.45);
        iconWrap.style.background = this._rgbCss(rgb, 0.16);
      } else {
        tile.style.borderColor = 'var(--mms-border)';
        tile.style.background = 'var(--mms-surface)';
        iconWrap.style.color = 'var(--mms-muted)';
        iconWrap.style.borderColor = 'var(--mms-border)';
        iconWrap.style.background = 'rgba(127, 127, 127, 0.12)';
      }
    });
  }

  _renderSettingsPanel() {
    const panel = this.shadowRoot.getElementById(`${this._uid}-settings`);
    if (!panel) return;

    panel.innerHTML = `
      <div class="settings-title">Design & Schnellkonfiguration (Live-Vorschau)</div>
      <div class="settings-grid">
        <label style="display:flex; align-items:center; gap:6px;">
          Akzentfarbe:
          <input type="color" id="${this._uid}-s-color" value="${this._esc(this._config.accent_color)}" />
        </label>
        <div class="swatches">
          ${ACCENT_SWATCHES.map((c) => `<button class="swatch-btn" data-swatch="${c}" style="background:${c};"></button>`).join('')}
        </div>
        <label><input type="checkbox" id="${this._uid}-s-hero" ${this._config.show_hero ? 'checked' : ''} /> KPI-Kacheln (Aktiv/Aus/Letzte)</label>
        <label><input type="checkbox" id="${this._uid}-s-list" ${this._config.layout === 'list' ? 'checked' : ''} /> Listen-Ansicht</label>
        <label><input type="checkbox" id="${this._uid}-s-compact" ${this._config.compact ? 'checked' : ''} /> Kompakt</label>
      </div>
      <div class="settings-actions">
        <button class="mini-btn" id="${this._uid}-s-copy">YAML für Dashboard kopieren</button>
      </div>
    `;

    panel.querySelector(`#${this._uid}-s-color`).addEventListener('input', (e) => {
      this._config.accent_color = e.target.value;
      this.style.setProperty('--mms-accent', e.target.value);
      this._updateState();
    });

    panel.querySelectorAll('[data-swatch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const c = btn.getAttribute('data-swatch');
        this._config.accent_color = c;
        panel.querySelector(`#${this._uid}-s-color`).value = c;
        this.style.setProperty('--mms-accent', c);
        this._updateState();
      });
    });

    panel.querySelector(`#${this._uid}-s-hero`).addEventListener('change', (e) => {
      this._config.show_hero = e.target.checked;
      this._structKey = '';
      this.setConfig(this._config);
    });

    panel.querySelector(`#${this._uid}-s-list`).addEventListener('change', (e) => {
      this._config.layout = e.target.checked ? 'list' : 'grid';
      this._structKey = '';
      this.setConfig(this._config);
    });

    panel.querySelector(`#${this._uid}-s-compact`).addEventListener('change', (e) => {
      this._config.compact = e.target.checked;
      this._structKey = '';
      this.setConfig(this._config);
    });

    panel.querySelector(`#${this._uid}-s-copy`).addEventListener('click', async (e) => {
      const yaml = this._generateYaml();
      try {
        await navigator.clipboard.writeText(yaml);
        e.target.textContent = 'Kopiert!';
        setTimeout(() => { e.target.textContent = 'YAML für Dashboard kopieren'; }, 2000);
      } catch {
        prompt('YAML kopieren:', yaml);
      }
    });
  }

  _generateYaml() {
    const entitiesYaml = this._config.entities
      .map((e) => {
        let block = `  - entity: ${e.entity}`;
        if (e.name) block += `\n    name: "${e.name}"`;
        if (e.icon) block += `\n    icon: "${e.icon}"`;
        return block;
      })
      .join('\n');

    return `type: custom:modern-mehrfach-schalter
title: "${this._config.title}"
subtitle: "${this._config.subtitle}"
accent_color: "${this._config.accent_color}"
layout: ${this._config.layout}
show_master: ${this._config.show_master}
show_header: ${this._config.show_header}
show_hero: ${this._config.show_hero}
show_footer: ${this._config.show_footer}
compact: ${this._config.compact}
entities:
${entitiesYaml}`;
  }
}

class ModernMehrfachSchalterEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = { entities: [] };
    this._hass = null;
  }

  setConfig(config) {
    const raw = Array.isArray(config.entities) ? config.entities : [];
    this._config = {
      title: 'Wohnzimmer',
      subtitle: '',
      accent_color: '#f97316',
      layout: 'grid',
      show_master: true,
      show_header: true,
      show_hero: true,
      show_footer: true,
      compact: false,
      ...config,
      entities: raw.slice(0, 6).map((item) =>
        typeof item === 'string'
          ? { entity: item, name: '', icon: '' }
          : { entity: item.entity || '', name: item.name || '', icon: item.icon || '' }
      )
    };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const dl = this.shadowRoot?.getElementById('switch-entities-list');
    if (dl && dl.children.length === 0) this._populateDatalist(dl);
  }

  _populateDatalist(dl) {
    if (!this._hass?.states) return;
    const allowed = ['switch.', 'input_boolean.', 'light.', 'fan.'];
    const ids = Object.keys(this._hass.states).filter((eid) => allowed.some((p) => eid.startsWith(p)));
    dl.innerHTML = ids
      .map((eid) => `<option value="${eid}">${this._hass.states[eid].attributes?.friendly_name || eid}</option>`)
      .join('');
  }

  _emitChange() {
    this.dispatchEvent(
      new CustomEvent('config-changed', {
        detail: { config: this._config },
        bubbles: true,
        composed: true
      })
    );
  }

  _esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  _render() {
    this.shadowRoot.innerHTML = `
      <style>
        .editor { display: flex; flex-direction: column; gap: 12px; padding: 8px 0; font-family: inherit; }
        .row { display: flex; flex-direction: column; gap: 4px; }
        .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .row-inline { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
        label { font-size: 0.84rem; font-weight: 600; color: var(--primary-text-color); }
        input[type="text"], select {
          padding: 8px 10px; border-radius: 8px; border: 1px solid var(--divider-color, #444);
          background: var(--card-background-color, #1c1c1e); color: var(--primary-text-color, #fff);
          font-size: 0.88rem; width: 100%; box-sizing: border-box;
        }
        .ent-row { display: grid; grid-template-columns: 1.2fr 0.9fr 0.8fr auto; gap: 6px; align-items: center; margin-bottom: 6px; }
        .btn {
          background: var(--secondary-background-color, #2a2a2e); border: 1px solid var(--divider-color, #444);
          color: var(--primary-text-color, #fff); border-radius: 8px; padding: 6px 10px;
          font-size: 0.8rem; font-weight: 600; cursor: pointer;
        }
      </style>

      <datalist id="switch-entities-list"></datalist>

      <div class="editor">
        <div class="row-2">
          <div class="row">
            <label>Kartentitel</label>
            <input type="text" id="ed-title" value="${this._esc(this._config.title)}" />
          </div>
          <div class="row">
            <label>Untertitel (optional)</label>
            <input type="text" id="ed-subtitle" value="${this._esc(this._config.subtitle)}" placeholder="leer = automatisch" />
          </div>
        </div>

        <div class="row-2">
          <div class="row">
            <label>Layout</label>
            <select id="ed-layout">
              <option value="grid" ${this._config.layout !== 'list' ? 'selected' : ''}>Automatisches Raster</option>
              <option value="list" ${this._config.layout === 'list' ? 'selected' : ''}>Liste (untereinander)</option>
            </select>
          </div>
          <div class="row-inline" style="padding-top:18px;">
            <label>Akzentfarbe</label>
            <input type="color" id="ed-accent" value="${this._esc(this._config.accent_color)}" />
          </div>
        </div>

        <div class="row-inline">
          <label>Header anzeigen</label>
          <input type="checkbox" id="ed-header" ${this._config.show_header !== false ? 'checked' : ''} />
        </div>
        <div class="row-inline">
          <label>Hero-Zeile & KPI-Kacheln (Aktiv / Aus / Letzte)</label>
          <input type="checkbox" id="ed-hero" ${this._config.show_hero !== false ? 'checked' : ''} />
        </div>
        <div class="row-inline">
          <label>"Alle aus / Alle an" Buttons (ab 2 Schaltern)</label>
          <input type="checkbox" id="ed-master" ${this._config.show_master !== false ? 'checked' : ''} />
        </div>
        <div class="row-inline">
          <label>Fußzeile mit Layout-Badge anzeigen</label>
          <input type="checkbox" id="ed-footer" ${this._config.show_footer !== false ? 'checked' : ''} />
        </div>
        <div class="row-inline">
          <label>Kompakte Kachelhöhe</label>
          <input type="checkbox" id="ed-compact" ${this._config.compact === true ? 'checked' : ''} />
        </div>

        <div class="row">
          <label>Schalter (1 bis 6)</label>
          ${this._config.entities
            .map(
              (item, i) => `
            <div class="ent-row">
              <input type="text" list="switch-entities-list" data-ent-id="${i}" value="${this._esc(item.entity)}" placeholder="switch.geraet_${i + 1}" />
              <input type="text" data-ent-name="${i}" value="${this._esc(item.name)}" placeholder="Name" />
              <input type="text" data-ent-icon="${i}" value="${this._esc(item.icon)}" placeholder="mdi:power" />
              <button class="btn" data-ent-del="${i}" title="Entfernen">×</button>
            </div>
          `
            )
            .join('')}
          ${this._config.entities.length < 6 ? `<button class="btn" id="ed-add" style="align-self:flex-start;">+ Schalter hinzufügen</button>` : ''}
        </div>
      </div>
    `;

    this._populateDatalist(this.shadowRoot.getElementById('switch-entities-list'));

    this.shadowRoot.getElementById('ed-title').addEventListener('input', (e) => {
      this._config = { ...this._config, title: e.target.value };
      this._emitChange();
    });
    this.shadowRoot.getElementById('ed-subtitle').addEventListener('input', (e) => {
      this._config = { ...this._config, subtitle: e.target.value };
      this._emitChange();
    });
    this.shadowRoot.getElementById('ed-layout').addEventListener('change', (e) => {
      this._config = { ...this._config, layout: e.target.value };
      this._emitChange();
    });
    this.shadowRoot.getElementById('ed-accent').addEventListener('input', (e) => {
      this._config = { ...this._config, accent_color: e.target.value };
      this._emitChange();
    });
    this.shadowRoot.getElementById('ed-header').addEventListener('change', (e) => {
      this._config = { ...this._config, show_header: e.target.checked };
      this._emitChange();
    });
    this.shadowRoot.getElementById('ed-hero').addEventListener('change', (e) => {
      this._config = { ...this._config, show_hero: e.target.checked };
      this._emitChange();
    });
    this.shadowRoot.getElementById('ed-master').addEventListener('change', (e) => {
      this._config = { ...this._config, show_master: e.target.checked };
      this._emitChange();
    });
    this.shadowRoot.getElementById('ed-footer').addEventListener('change', (e) => {
      this._config = { ...this._config, show_footer: e.target.checked };
      this._emitChange();
    });
    this.shadowRoot.getElementById('ed-compact').addEventListener('change', (e) => {
      this._config = { ...this._config, compact: e.target.checked };
      this._emitChange();
    });

    this.shadowRoot.querySelectorAll('[data-ent-id]').forEach((el) => {
      el.addEventListener('change', (e) => {
        const idx = Number(e.target.getAttribute('data-ent-id'));
        const next = this._config.entities.map((it, i) => (i === idx ? { ...it, entity: e.target.value.trim() } : it));
        this._config = { ...this._config, entities: next };
        this._emitChange();
      });
    });
    this.shadowRoot.querySelectorAll('[data-ent-name]').forEach((el) => {
      el.addEventListener('input', (e) => {
        const idx = Number(e.target.getAttribute('data-ent-name'));
        const next = this._config.entities.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it));
        this._config = { ...this._config, entities: next };
        this._emitChange();
      });
    });
    this.shadowRoot.querySelectorAll('[data-ent-icon]').forEach((el) => {
      el.addEventListener('input', (e) => {
        const idx = Number(e.target.getAttribute('data-ent-icon'));
        const next = this._config.entities.map((it, i) => (i === idx ? { ...it, icon: e.target.value.trim() } : it));
        this._config = { ...this._config, entities: next };
        this._emitChange();
      });
    });
    this.shadowRoot.querySelectorAll('[data-ent-del]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        if (this._config.entities.length <= 1) return;
        const idx = Number(e.target.getAttribute('data-ent-del'));
        this._config = { ...this._config, entities: this._config.entities.filter((_, i) => i !== idx) };
        this._emitChange();
        this._render();
      });
    });
    this.shadowRoot.getElementById('ed-add')?.addEventListener('click', () => {
      if (this._config.entities.length >= 6) return;
      this._config = {
        ...this._config,
        entities: [...this._config.entities, { entity: '', name: `Schalter ${this._config.entities.length + 1}`, icon: 'mdi:power' }]
      };
      this._emitChange();
      this._render();
    });
  }
}

customElements.define('modern-mehrfach-schalter', ModernMehrfachSchalter);
customElements.define('modern-mehrfach-schalter-editor', ModernMehrfachSchalterEditor);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'modern-mehrfach-schalter',
  name: 'Modern Mehrfach-Schalter',
  description: 'Moderne Schalter-Karte für 1 bis 6 Geräte mit KPI-Kacheln (Aktiv, Aus, Letzte), automatischem Raster und Dark-/Light-Mode.'
});