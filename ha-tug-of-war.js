class HaTugOfWarEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = {};
    this._hass = null;
    this._built = false;
  }

  setConfig(config) {
    this._config = config;
    this._updateForms();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._built) {
      this.shadowRoot.querySelectorAll('ha-form').forEach((f) => { f.hass = hass; });
    }
  }

  connectedCallback() {
    if (!this._built) this._buildDOM();
  }

  _buildDOM() {
    const sr = this.shadowRoot;
    sr.innerHTML = `
      <style>
        .section { margin-bottom: 16px; }
        .section-title {
          font-weight: 600;
          font-size: 0.85em;
          color: var(--secondary-text-color);
          text-transform: uppercase;
          letter-spacing: 0.05em;
          margin-bottom: 4px;
          padding: 0 2px;
        }
        ha-form { display: block; }
      </style>
      <div class="section">
        <div class="section-title">Card</div>
        <ha-form id="card-form"></ha-form>
      </div>
      <div class="section">
        <div class="section-title">Left entity</div>
        <ha-form id="left-form"></ha-form>
      </div>
      <div class="section">
        <div class="section-title">Right entity</div>
        <ha-form id="right-form"></ha-form>
      </div>
    `;

    const cardSchema = [
      { name: 'title', selector: { text: {} } },
      { name: 'height', selector: { number: { min: 4, max: 100, mode: 'box', step: 1 } } },
      { name: 'show_icons', selector: { boolean: {} } },
      { name: 'max', selector: { number: { min: 0, mode: 'box', step: 1 } } },
    ];
    const cardLabels = { title: 'Title', height: 'Bar height (px)', show_icons: 'Show icons', max: 'Max value' };

    const entitySchema = [
      { name: 'id', required: true, selector: { entity: {} } },
      { name: 'name', selector: { text: {} } },
      { name: 'color', selector: { text: {} } },
      { name: 'icon', selector: { icon: {} } },
    ];
    const entityLabels = { id: 'Entity', name: 'Display name', color: 'Color (CSS)', icon: 'Icon override' };

    const cardForm = sr.getElementById('card-form');
    cardForm.schema = cardSchema;
    cardForm.computeLabel = (s) => cardLabels[s.name] || s.name;
    cardForm.addEventListener('value-changed', (e) => {
      const v = e.detail.value;
      const cfg = { ...this._config };
      if (v.title) cfg.title = v.title; else delete cfg.title;
      cfg.height = v.height;
      cfg.show_icons = v.show_icons;
      if (v.max != null && v.max !== '' && !isNaN(Number(v.max))) cfg.max = v.max;
      else delete cfg.max;
      this._fire(cfg);
    });

    const leftForm = sr.getElementById('left-form');
    leftForm.schema = entitySchema;
    leftForm.computeLabel = (s) => entityLabels[s.name] || s.name;
    leftForm.addEventListener('value-changed', (e) => {
      this._fire({ ...this._config, entity_left: e.detail.value });
    });

    const rightForm = sr.getElementById('right-form');
    rightForm.schema = entitySchema;
    rightForm.computeLabel = (s) => entityLabels[s.name] || s.name;
    rightForm.addEventListener('value-changed', (e) => {
      this._fire({ ...this._config, entity_right: e.detail.value });
    });

    this._built = true;
    this._updateForms();
  }

  _updateForms() {
    if (!this._built) return;
    const cfg = this._config;
    const sr = this.shadowRoot;

    const cardForm = sr.getElementById('card-form');
    if (cardForm) {
      cardForm.data = {
        title: cfg.title || '',
        height: cfg.height ?? 20,
        show_icons: cfg.show_icons !== false,
        max: cfg.max,
      };
      if (this._hass) cardForm.hass = this._hass;
    }

    const leftForm = sr.getElementById('left-form');
    if (leftForm) {
      leftForm.data = { ...(cfg.entity_left || {}) };
      if (this._hass) leftForm.hass = this._hass;
    }

    const rightForm = sr.getElementById('right-form');
    if (rightForm) {
      rightForm.data = { ...(cfg.entity_right || {}) };
      if (this._hass) rightForm.hass = this._hass;
    }
  }

  _fire(config) {
    this._config = config;
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config } }));
  }
}

customElements.define('ha-tug-of-war-editor', HaTugOfWarEditor);

// ---------------------------------------------------------------------------

class HaTugOfWar extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = null;
    this._hass = null;
    this._built = false;
  }

  static getStubConfig() {
    return {
      entity_left: { id: '', color: 'var(--primary-color)' },
      entity_right: { id: '', color: 'var(--error-color)' },
      height: 20,
      show_icons: true,
    };
  }

  static getConfigElement() {
    return document.createElement('ha-tug-of-war-editor');
  }

  setConfig(config) {
    if (!config.entity_left?.id) throw new Error('ha-tug-of-war: entity_left.id is required');
    if (!config.entity_right?.id) throw new Error('ha-tug-of-war: entity_right.id is required');
    this._config = {
      height: 20,
      show_icons: true,
      ...config,
      entity_left: { color: 'var(--primary-color)', ...config.entity_left },
      entity_right: { color: 'var(--error-color)', ...config.entity_right },
    };
    this._built = false;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    return 2;
  }

  _fireMoreInfo(entityId) {
    this.dispatchEvent(new CustomEvent('hass-more-info', {
      composed: true,
      bubbles: true,
      detail: { entityId },
    }));
  }

  _getData() {
    const { entity_left, entity_right, max } = this._config;
    const s1 = this._hass.states[entity_left.id];
    const s2 = this._hass.states[entity_right.id];

    if (!s1) return { error: `Entity not found: ${entity_left.id}` };
    if (!s2) return { error: `Entity not found: ${entity_right.id}` };

    const isBad = (s) => ['unavailable', 'unknown'].includes(s.state);
    if (isBad(s1)) return { error: `Entity unavailable: ${entity_left.id}` };
    if (isBad(s2)) return { error: `Entity unavailable: ${entity_right.id}` };

    const v1 = parseFloat(s1.state);
    const v2 = parseFloat(s2.state);
    if (isNaN(v1)) return { error: `Non-numeric state for ${entity_left.id}: "${s1.state}"` };
    if (isNaN(v2)) return { error: `Non-numeric state for ${entity_right.id}: "${s2.state}"` };

    let pct1;
    if (max !== undefined) {
      const m = parseFloat(max);
      pct1 = m > 0 ? (Math.min(Math.max(v1, 0), m) / m) * 100 : 50;
    } else {
      const tot = v1 + v2;
      pct1 = tot > 0 ? (v1 / tot) * 100 : 50;
    }

    return {
      v1, v2,
      pct1,
      pct2: 100 - pct1,
      s1, s2,
      u1: s1.attributes.unit_of_measurement || '',
      u2: s2.attributes.unit_of_measurement || '',
    };
  }

  _render() {
    if (!this._config || !this._hass) return;

    const d = this._getData();

    if (d.error) {
      this._renderWarning(d.error);
      this._built = false;
      return;
    }

    if (!this._built) {
      this._buildDOM(d);
      this._built = true;
    } else {
      this._updateDOM(d);
    }
  }

  _buildDOM(d) {
    const cfg = this._config;
    const { v1, v2, pct1, pct2, s1, s2, u1, u2 } = d;

    const n1 = cfg.entity_left.name || s1.attributes.friendly_name || cfg.entity_left.id;
    const n2 = cfg.entity_right.name || s2.attributes.friendly_name || cfg.entity_right.id;
    const h = cfg.height;
    const r = Math.max(Math.floor(h / 2), 4);
    const c1 = cfg.entity_left.color;
    const c2 = cfg.entity_right.color;
    const showIcons = cfg.show_icons !== false;
    const icon1 = showIcons ? (cfg.entity_left.icon || s1.attributes.icon || null) : null;
    const icon2 = showIcons ? (cfg.entity_right.icon || s2.attributes.icon || null) : null;
    const badgePos = Math.max(3, Math.min(pct1, 97));

    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        ha-card {
          background: var(--card-background-color);
          border-radius: var(--ha-card-border-radius, 12px);
          box-shadow: var(--ha-card-box-shadow);
          border: 1px solid var(--ha-card-border-color, transparent);
        }
        .card-content { padding: 16px; }
        .card-title {
          font-size: var(--ha-card-header-font-size, 1.4em);
          font-weight: 500;
          color: var(--ha-card-header-color, var(--primary-text-color));
          letter-spacing: -0.012em;
          line-height: 1.2;
          margin-bottom: 12px;
        }
        .versus-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 8px;
          font-size: 0.875em;
          color: var(--primary-text-color);
          gap: 8px;
        }
        .side {
          display: flex;
          align-items: center;
          gap: 4px;
          font-weight: 500;
          max-width: 45%;
          overflow: hidden;
          cursor: pointer;
          border-radius: 4px;
          padding: 2px 4px;
          margin: -2px -4px;
          transition: background 0.15s ease;
          -webkit-tap-highlight-color: transparent;
        }
        .side:hover { background: var(--secondary-background-color); }
        .side span {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        ha-icon { --mdc-icon-size: 18px; flex-shrink: 0; }
        .bar-wrap {
          position: relative;
          margin-bottom: 8px;
        }
        .bar {
          height: ${h}px;
          display: flex;
          border-radius: ${r}px;
          overflow: hidden;
          width: 100%;
        }
        .fill {
          transition: flex-grow 0.5s ease;
          cursor: pointer;
        }
        .left-fill {
          background: ${c1};
          border-radius: ${r}px 0 0 ${r}px;
        }
        .right-fill {
          background: ${c2};
          border-radius: 0 ${r}px ${r}px 0;
        }
        .vs-badge {
          position: absolute;
          top: 50%;
          transform: translate(-50%, -50%);
          width: 28px;
          height: 28px;
          border-radius: 50%;
          background: var(--card-background-color);
          border: 1.5px solid var(--ha-card-border-color, rgba(128,128,128,0.45));
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
          font-size: 9px;
          color: var(--primary-text-color);
          z-index: 10;
          pointer-events: none;
          transition: left 0.5s ease;
          box-sizing: border-box;
          user-select: none;
        }
        .versus-footer {
          display: flex;
          justify-content: space-between;
          font-size: 0.85em;
        }
        .val { font-weight: 500; color: var(--secondary-text-color); }
      </style>
      <ha-card>
        <div class="card-content">
          ${cfg.title ? `<div class="card-title">${cfg.title}</div>` : ''}
          <div class="versus-header">
            <span class="side left" role="button" tabindex="0" aria-label="${n1}">
              ${icon1 ? `<ha-icon icon="${icon1}"></ha-icon>` : ''}
              <span>${n1}</span>
            </span>
            <span class="side right" role="button" tabindex="0" aria-label="${n2}">
              <span>${n2}</span>
              ${icon2 ? `<ha-icon icon="${icon2}"></ha-icon>` : ''}
            </span>
          </div>
          <div class="bar-wrap">
            <div class="bar">
              <div class="fill left-fill" style="flex-grow: ${pct1}" role="button" tabindex="0" aria-label="${n1}"></div>
              <div class="fill right-fill" style="flex-grow: ${pct2}" role="button" tabindex="0" aria-label="${n2}"></div>
            </div>
            <div class="vs-badge" style="left: ${badgePos}%">VS</div>
          </div>
          <div class="versus-footer">
            <span class="val left">${v1} ${u1}</span>
            <span class="val right">${v2} ${u2}</span>
          </div>
        </div>
      </ha-card>
    `;

    const sr = this.shadowRoot;
    const leftId = cfg.entity_left.id;
    const rightId = cfg.entity_right.id;

    const activate = (handler) => (e) => {
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      if (e.type === 'keydown') e.preventDefault();
      handler();
    };

    const openLeft = () => this._fireMoreInfo(leftId);
    const openRight = () => this._fireMoreInfo(rightId);

    ['.side.left', '.left-fill'].forEach((sel) => {
      const el = sr.querySelector(sel);
      el.addEventListener('click', openLeft);
      el.addEventListener('keydown', activate(openLeft));
    });
    ['.side.right', '.right-fill'].forEach((sel) => {
      const el = sr.querySelector(sel);
      el.addEventListener('click', openRight);
      el.addEventListener('keydown', activate(openRight));
    });
  }

  _updateDOM(d) {
    const { v1, v2, pct1, pct2, u1, u2 } = d;
    const sr = this.shadowRoot;
    const badgePos = Math.max(3, Math.min(pct1, 97));

    const lf = sr.querySelector('.left-fill');
    const rf = sr.querySelector('.right-fill');
    const badge = sr.querySelector('.vs-badge');
    const valL = sr.querySelector('.val.left');
    const valR = sr.querySelector('.val.right');

    if (lf) lf.style.flexGrow = String(pct1);
    if (rf) rf.style.flexGrow = String(pct2);
    if (badge) badge.style.left = `${badgePos}%`;
    if (valL) valL.textContent = `${v1} ${u1}`;
    if (valR) valR.textContent = `${v2} ${u2}`;
  }

  _renderWarning(message) {
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        ha-card {
          background: var(--card-background-color);
          border-radius: var(--ha-card-border-radius, 12px);
          box-shadow: var(--ha-card-box-shadow);
        }
        .card-content { padding: 16px; }
        .warning { color: var(--warning-color, #ff9800); font-size: 0.875em; }
      </style>
      <ha-card>
        <div class="card-content">
          <div class="warning">&#9888; ${message}</div>
        </div>
      </ha-card>
    `;
  }
}

customElements.define('ha-tug-of-war', HaTugOfWar);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'ha-tug-of-war',
  name: 'HA Tug of War',
  description: 'Two entities displayed as a split versus progress bar.',
  preview: true,
});
