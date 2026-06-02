class HaTugOfWar extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = null;
    this._hass = null;
    this._built = false;
  }

  setConfig(config) {
    if (!config.entity_1) throw new Error('ha-tug-of-war: entity_1 is required');
    if (!config.entity_2) throw new Error('ha-tug-of-war: entity_2 is required');
    this._config = {
      height: 20,
      show_icons: true,
      color_1: 'var(--primary-color)',
      color_2: 'var(--error-color)',
      ...config,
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

  _getData() {
    const { entity_1, entity_2, max } = this._config;
    const s1 = this._hass.states[entity_1];
    const s2 = this._hass.states[entity_2];

    if (!s1) return { error: `Entity not found: ${entity_1}` };
    if (!s2) return { error: `Entity not found: ${entity_2}` };

    const isBad = (s) => ['unavailable', 'unknown'].includes(s.state);
    if (isBad(s1)) return { error: `Entity unavailable: ${entity_1}` };
    if (isBad(s2)) return { error: `Entity unavailable: ${entity_2}` };

    const v1 = parseFloat(s1.state);
    const v2 = parseFloat(s2.state);
    if (isNaN(v1)) return { error: `Non-numeric state for ${entity_1}: "${s1.state}"` };
    if (isNaN(v2)) return { error: `Non-numeric state for ${entity_2}: "${s2.state}"` };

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

    const n1 = cfg.name_1 || s1.attributes.friendly_name || cfg.entity_1;
    const n2 = cfg.name_2 || s2.attributes.friendly_name || cfg.entity_2;
    const h = cfg.height;
    const r = Math.max(Math.floor(h / 2), 4);
    const c1 = cfg.color_1;
    const c2 = cfg.color_2;
    const showIcons = cfg.show_icons !== false;
    const icon1 = showIcons ? (s1.attributes.icon || null) : null;
    const icon2 = showIcons ? (s2.attributes.icon || null) : null;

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
          font-size: 1em;
          font-weight: 500;
          color: var(--primary-text-color);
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
        }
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
        .fill { transition: flex-grow 0.5s ease; }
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
          border: 1.5px solid var(--ha-card-border-color, rgba(128, 128, 128, 0.45));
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
            <span class="side left">
              ${icon1 ? `<ha-icon icon="${icon1}"></ha-icon>` : ''}
              <span>${n1}</span>
            </span>
            <span class="side right">
              <span>${n2}</span>
              ${icon2 ? `<ha-icon icon="${icon2}"></ha-icon>` : ''}
            </span>
          </div>
          <div class="bar-wrap">
            <div class="bar">
              <div class="fill left-fill" style="flex-grow: ${pct1}"></div>
              <div class="fill right-fill" style="flex-grow: ${pct2}"></div>
            </div>
            <div class="vs-badge" style="left: ${pct1}%">VS</div>
          </div>
          <div class="versus-footer">
            <span class="val left">${v1} ${u1}</span>
            <span class="val right">${v2} ${u2}</span>
          </div>
        </div>
      </ha-card>
    `;
  }

  _updateDOM(d) {
    const { v1, v2, pct1, pct2, u1, u2 } = d;
    const sr = this.shadowRoot;

    const lf = sr.querySelector('.left-fill');
    const rf = sr.querySelector('.right-fill');
    const badge = sr.querySelector('.vs-badge');
    const valL = sr.querySelector('.val.left');
    const valR = sr.querySelector('.val.right');

    if (lf) lf.style.flexGrow = String(pct1);
    if (rf) rf.style.flexGrow = String(pct2);
    if (badge) badge.style.left = `${pct1}%`;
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
});
