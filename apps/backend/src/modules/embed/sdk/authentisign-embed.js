/**
 * AuthentiSign Embedded Signing SDK v1.0
 *
 * Drop-in JavaScript SDK that lets tenants open a secure signing popup
 * from their own frontend with a single API call.
 *
 * Usage:
 *   <script src="https://your-authentisign-host/api/v1/embed/sdk.js"></script>
 *   <script>
 *     const signer = AuthentiSign.open({
 *       serverUrl: 'https://your-authentisign-host',
 *       token: '<embed-token-from-your-backend>',
 *       // OR let the SDK create the session for you:
 *       // apiKey:       'ask_live_xxx',
 *       // envelopeId:   'uuid',
 *       // recipientId:  'uuid',
 *       onReady:      function()      { console.log('Signer loaded');       },
 *       onCompleted:  function(data)  { console.log('Signed!', data);       },
 *       onDeclined:   function(data)  { console.log('Declined', data);      },
 *       onError:      function(err)   { console.error('Error', err);        },
 *       onClose:      function()      { console.log('Popup closed');        },
 *     });
 *
 *     // Programmatically close:
 *     signer.close();
 *   </script>
 */
(function (global) {
  'use strict';

  /* ===================================================================
   *  CONSTANTS
   * =================================================================== */
  var SDK_VERSION = '1.0.0';
  var MODAL_Z_INDEX = 2147483647; // max z-index — always on top
  var NAMESPACE = 'signdoc';
  var IFRAME_SANDBOX =
    'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox';

  /* ===================================================================
   *  STYLES (injected once)
   * =================================================================== */
  var STYLE_ID = 'authentisign-embed-styles';

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      /* Overlay */
      '.as-overlay{',
      '  position:fixed;top:0;left:0;width:100%;height:100%;',
      '  background:rgba(0,0,0,0.6);backdrop-filter:blur(4px);',
      '  z-index:' + MODAL_Z_INDEX + ';',
      '  display:flex;align-items:center;justify-content:center;',
      '  opacity:0;transition:opacity .25s ease;',
      '  font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Oxygen,Ubuntu,sans-serif;',
      '}',
      '.as-overlay.as-visible{opacity:1;}',

      /* Container */
      '.as-container{',
      '  position:relative;width:95%;max-width:960px;height:90vh;max-height:780px;',
      '  background:#0f0e22;border-radius:16px;overflow:hidden;',
      '  box-shadow:0 25px 60px rgba(0,0,0,0.5),0 0 0 1px rgba(139,92,246,0.2);',
      '  display:flex;flex-direction:column;',
      '  transform:scale(0.95);transition:transform .25s ease;',
      '}',
      '.as-overlay.as-visible .as-container{transform:scale(1);}',

      /* Header */
      '.as-header{',
      '  display:flex;align-items:center;justify-content:space-between;',
      '  padding:12px 20px;border-bottom:1px solid rgba(139,92,246,0.15);',
      '  background:#13112a;flex-shrink:0;',
      '}',
      '.as-title{',
      '  font-size:14px;font-weight:600;color:#e9d5ff;margin:0;',
      '  display:flex;align-items:center;gap:8px;',
      '}',
      '.as-title svg{width:18px;height:18px;color:#8b5cf6;}',
      '.as-badge{',
      '  font-size:10px;padding:2px 8px;border-radius:9999px;',
      '  background:rgba(139,92,246,0.15);color:#a78bfa;font-weight:500;',
      '}',
      '.as-close-btn{',
      '  background:none;border:none;color:#a78bfa;cursor:pointer;',
      '  padding:6px;border-radius:8px;transition:background .15s;',
      '  display:flex;align-items:center;justify-content:center;',
      '}',
      '.as-close-btn:hover{background:rgba(139,92,246,0.15);}',

      /* Body / iframe */
      '.as-body{flex:1;position:relative;overflow:hidden;}',
      '.as-iframe{width:100%;height:100%;border:none;display:block;}',

      /* Loading state */
      '.as-loading{',
      '  position:absolute;inset:0;display:flex;flex-direction:column;',
      '  align-items:center;justify-content:center;background:#0f0e22;',
      '  transition:opacity .3s ease;',
      '}',
      '.as-loading.as-hidden{opacity:0;pointer-events:none;}',
      '.as-spinner{',
      '  width:40px;height:40px;border:3px solid rgba(139,92,246,0.2);',
      '  border-top-color:#8b5cf6;border-radius:50%;',
      '  animation:as-spin .8s linear infinite;',
      '}',
      '@keyframes as-spin{to{transform:rotate(360deg);}}',
      '.as-loading-text{',
      '  margin-top:16px;font-size:13px;color:rgba(168,139,250,0.5);',
      '}',

      /* Secured badge */
      '.as-footer{',
      '  display:flex;align-items:center;justify-content:center;gap:6px;',
      '  padding:8px;border-top:1px solid rgba(139,92,246,0.1);',
      '  background:#0b0a1a;flex-shrink:0;',
      '}',
      '.as-footer span{font-size:11px;color:rgba(168,139,250,0.35);}',
      '.as-footer svg{width:12px;height:12px;color:rgba(34,197,94,0.6);}',

      /* Responsive */
      '@media(max-width:640px){',
      '  .as-container{width:100%;height:100%;max-height:100%;border-radius:0;}',
      '}',
    ].join('\n');
    document.head.appendChild(style);
  }

  /* ===================================================================
   *  SVG ICONS
   * =================================================================== */
  var ICON_DOCUMENT =
    '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">' +
    '<path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z"/>' +
    '</svg>';

  var ICON_CLOSE =
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>' +
    '</svg>';

  var ICON_SHIELD =
    '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">' +
    '<path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z"/>' +
    '</svg>';

  /* ===================================================================
   *  UTILITY
   * =================================================================== */
  function noop() {}

  function extractOrigin(url) {
    try {
      var u = new URL(url);
      return u.origin;
    } catch (e) {
      return null;
    }
  }

  /* ===================================================================
   *  SESSION INSTANCE
   * =================================================================== */

  /**
   * @constructor — private, use AuthentiSign.open() instead
   */
  function SigningSession(opts) {
    this._opts = opts;
    this._overlay = null;
    this._iframe = null;
    this._messageHandler = null;
    this._destroyed = false;
    this._iframeOrigin = null;
  }

  SigningSession.prototype.destroy = function () {
    if (this._destroyed) return;
    this._destroyed = true;
    if (this._messageHandler) {
      window.removeEventListener('message', this._messageHandler);
    }
    if (this._overlay && this._overlay.parentNode) {
      // Fade out
      this._overlay.classList.remove('as-visible');
      var overlay = this._overlay;
      setTimeout(function () {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }, 300);
    }
    this._overlay = null;
    this._iframe = null;
  };

  SigningSession.prototype.close = function () {
    var onClose = this._opts.onClose || noop;
    this.destroy();
    onClose();
  };

  SigningSession.prototype._render = function (embedUrl) {
    var self = this;
    injectStyles();

    // Parse the iframe origin for postMessage validation
    this._iframeOrigin = extractOrigin(embedUrl);

    // Build the DOM
    var overlay = document.createElement('div');
    overlay.className = 'as-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Document Signing');

    var container = document.createElement('div');
    container.className = 'as-container';

    // Header
    var header = document.createElement('div');
    header.className = 'as-header';
    header.innerHTML =
      '<div class="as-title">' +
      ICON_DOCUMENT +
      '<span>Document Signing</span>' +
      '<span class="as-badge">Secure</span>' +
      '</div>';

    var closeBtn = document.createElement('button');
    closeBtn.className = 'as-close-btn';
    closeBtn.setAttribute('aria-label', 'Close signing popup');
    closeBtn.innerHTML = ICON_CLOSE;
    closeBtn.addEventListener('click', function () {
      self.close();
    });
    header.appendChild(closeBtn);

    // Body
    var body = document.createElement('div');
    body.className = 'as-body';

    // Loading indicator
    var loading = document.createElement('div');
    loading.className = 'as-loading';
    loading.innerHTML =
      '<div class="as-spinner"></div>' +
      '<div class="as-loading-text">Loading secure signing session…</div>';
    body.appendChild(loading);

    // Iframe
    var iframeUrl =
      embedUrl +
      (embedUrl.indexOf('?') >= 0 ? '&' : '?') +
      'origin=' +
      encodeURIComponent(window.location.origin);

    var iframe = document.createElement('iframe');
    iframe.className = 'as-iframe';
    iframe.setAttribute('sandbox', IFRAME_SANDBOX);
    iframe.setAttribute('allow', 'clipboard-write');
    iframe.setAttribute('title', 'AuthentiSign Document Signing');
    iframe.src = iframeUrl;
    body.appendChild(iframe);

    this._iframe = iframe;

    // Footer
    var footer = document.createElement('div');
    footer.className = 'as-footer';
    footer.innerHTML =
      ICON_SHIELD + '<span>Secured by AuthentiSign &middot; 256-bit encryption</span>';

    container.appendChild(header);
    container.appendChild(body);
    container.appendChild(footer);
    overlay.appendChild(container);

    // Close on overlay click (outside container)
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) {
        self.close();
      }
    });

    // Close on Escape key
    this._escHandler = function (e) {
      if (e.key === 'Escape') self.close();
    };
    document.addEventListener('keydown', this._escHandler);

    // Trap focus inside modal on open
    document.body.appendChild(overlay);
    this._overlay = overlay;

    // Trigger entrance animation
    requestAnimationFrame(function () {
      overlay.classList.add('as-visible');
    });

    // Hide loading when iframe signals ready
    iframe.addEventListener('load', function () {
      // Fallback: hide loading after iframe load even if postMessage is delayed
      setTimeout(function () {
        loading.classList.add('as-hidden');
      }, 2000);
    });

    // Listen for postMessage events from iframe
    this._messageHandler = function (event) {
      // Strict origin validation
      if (self._iframeOrigin && event.origin !== self._iframeOrigin) return;
      if (!event.data || typeof event.data !== 'object') return;
      if (typeof event.data.type !== 'string') return;
      if (event.data.type.indexOf(NAMESPACE + ':') !== 0) return;

      var type = event.data.type;
      var payload = event.data.payload || {};

      switch (type) {
        case 'signdoc:ready':
        case 'signdoc:sessionLoaded':
          loading.classList.add('as-hidden');
          (self._opts.onReady || noop)(payload);
          break;

        case 'signdoc:completed':
          (self._opts.onCompleted || noop)(payload);
          // Auto-close after short delay to show completion state
          setTimeout(function () {
            self.close();
          }, 1500);
          break;

        case 'signdoc:declined':
          (self._opts.onDeclined || noop)(payload);
          setTimeout(function () {
            self.close();
          }, 1000);
          break;

        case 'signdoc:error':
          (self._opts.onError || noop)(payload);
          break;

        case 'signdoc:sessionExpired':
          (self._opts.onError || noop)({
            reason: 'session_expired',
            message: 'Signing session has expired',
          });
          setTimeout(function () {
            self.close();
          }, 2000);
          break;

        case 'signdoc:fieldChanged':
          (self._opts.onFieldChanged || noop)(payload);
          break;

        case 'signdoc:completionStarted':
          (self._opts.onCompletionStarted || noop)(payload);
          break;
      }
    };

    window.addEventListener('message', this._messageHandler);
  };

  /* ===================================================================
   *  INLINE MOUNT (renders in a container element, no modal)
   * =================================================================== */
  SigningSession.prototype._mount = function (container, embedUrl) {
    var self = this;
    injectStyles();

    this._iframeOrigin = extractOrigin(embedUrl);

    var wrapper = typeof container === 'string' ? document.getElementById(container) : container;

    if (!wrapper) {
      throw new Error('[AuthentiSign] Container element not found: ' + container);
    }

    var iframeUrl =
      embedUrl +
      (embedUrl.indexOf('?') >= 0 ? '&' : '?') +
      'origin=' +
      encodeURIComponent(window.location.origin);

    var iframe = document.createElement('iframe');
    iframe.className = 'as-iframe';
    iframe.setAttribute('sandbox', IFRAME_SANDBOX);
    iframe.setAttribute('allow', 'clipboard-write');
    iframe.setAttribute('title', 'AuthentiSign Document Signing');
    iframe.style.width = '100%';
    iframe.style.height = '100%';
    iframe.style.minHeight = '600px';
    iframe.style.border = 'none';
    iframe.style.borderRadius = '12px';
    iframe.src = iframeUrl;

    wrapper.innerHTML = '';
    wrapper.appendChild(iframe);
    this._iframe = iframe;

    // Listen for postMessage
    this._messageHandler = function (event) {
      if (self._iframeOrigin && event.origin !== self._iframeOrigin) return;
      if (!event.data || typeof event.data !== 'object') return;
      if (typeof event.data.type !== 'string') return;
      if (event.data.type.indexOf(NAMESPACE + ':') !== 0) return;

      var type = event.data.type;
      var payload = event.data.payload || {};

      switch (type) {
        case 'signdoc:ready':
        case 'signdoc:sessionLoaded':
          (self._opts.onReady || noop)(payload);
          break;
        case 'signdoc:completed':
          (self._opts.onCompleted || noop)(payload);
          break;
        case 'signdoc:declined':
          (self._opts.onDeclined || noop)(payload);
          break;
        case 'signdoc:error':
          (self._opts.onError || noop)(payload);
          break;
        case 'signdoc:sessionExpired':
          (self._opts.onError || noop)({ reason: 'session_expired' });
          break;
        case 'signdoc:fieldChanged':
          (self._opts.onFieldChanged || noop)(payload);
          break;
        case 'signdoc:completionStarted':
          (self._opts.onCompletionStarted || noop)(payload);
          break;
      }
    };
    window.addEventListener('message', this._messageHandler);
  };

  /* ===================================================================
   *  PUBLIC API
   * =================================================================== */
  var AuthentiSign = {
    version: SDK_VERSION,

    /**
     * Open the signing experience in a secure modal popup.
     *
     * @param {Object} opts
     * @param {string} opts.serverUrl  - AuthentiSign API base (e.g. 'http://localhost:3001')
     * @param {string} [opts.token]    - Pre-created embed token (from your backend)
     * @param {string} [opts.apiKey]   - API key (if creating session from frontend — not recommended for production)
     * @param {string} [opts.bearerToken] - JWT Bearer token (if creating session from frontend)
     * @param {string} [opts.envelopeId] - Envelope ID (required if token not provided)
     * @param {string} [opts.recipientId] - Recipient ID (required if token not provided)
     * @param {Function} [opts.onReady]       - Called when signer UI is loaded
     * @param {Function} [opts.onCompleted]   - Called when signing is completed
     * @param {Function} [opts.onDeclined]    - Called when signer declines
     * @param {Function} [opts.onError]       - Called on error
     * @param {Function} [opts.onClose]       - Called when popup is closed
     * @param {Function} [opts.onFieldChanged] - Called when a field value changes
     * @returns {SigningSession} session handle with .close() method
     */
    open: function (opts) {
      if (!opts) throw new Error('[AuthentiSign] Options are required');
      if (!opts.serverUrl) throw new Error('[AuthentiSign] serverUrl is required');

      var session = new SigningSession(opts);

      if (opts.token) {
        // Token already provided — just open the embed URL
        var embedUrl = opts.serverUrl.replace(/\/+$/, '') + '/embed/sign/' + opts.token;
        session._render(embedUrl);
      } else if ((opts.apiKey || opts.bearerToken) && opts.envelopeId && opts.recipientId) {
        // Create session via API, then open
        var apiUrl = opts.serverUrl.replace(/\/+$/, '') + '/api/v1/embed/sessions';
        var headers = { 'Content-Type': 'application/json' };
        if (opts.apiKey) headers['X-API-Key'] = opts.apiKey;
        if (opts.bearerToken) headers['Authorization'] = 'Bearer ' + opts.bearerToken;

        fetch(apiUrl, {
          method: 'POST',
          headers: headers,
          body: JSON.stringify({
            envelopeId: opts.envelopeId,
            recipientId: opts.recipientId,
            returnUrl: window.location.origin,
          }),
        })
          .then(function (res) {
            if (!res.ok) {
              return res.json().then(function (err) {
                throw new Error(err.message || 'Failed to create signing session');
              });
            }
            return res.json();
          })
          .then(function (data) {
            if (data.url) {
              session._render(data.url);
            } else {
              var embedUrl = opts.serverUrl.replace(/\/+$/, '') + '/embed/sign/' + data.token;
              session._render(embedUrl);
            }
          })
          .catch(function (err) {
            (opts.onError || noop)({ reason: 'session_create_failed', message: err.message });
            session.destroy();
          });
      } else {
        throw new Error(
          '[AuthentiSign] Provide either {token} or {apiKey/bearerToken + envelopeId + recipientId}',
        );
      }

      return session;
    },

    /**
     * Mount the signing experience inline into a container element (no modal).
     *
     * @param {string|HTMLElement} container - Element ID or DOM element
     * @param {Object} opts - Same options as open()
     * @returns {SigningSession} session handle with .close() method
     */
    mount: function (container, opts) {
      if (!opts) throw new Error('[AuthentiSign] Options are required');
      if (!opts.serverUrl) throw new Error('[AuthentiSign] serverUrl is required');

      var session = new SigningSession(opts);

      if (opts.token) {
        var embedUrl = opts.serverUrl.replace(/\/+$/, '') + '/embed/sign/' + opts.token;
        session._mount(container, embedUrl);
      } else if ((opts.apiKey || opts.bearerToken) && opts.envelopeId && opts.recipientId) {
        var apiUrl = opts.serverUrl.replace(/\/+$/, '') + '/api/v1/embed/sessions';
        var headers = { 'Content-Type': 'application/json' };
        if (opts.apiKey) headers['X-API-Key'] = opts.apiKey;
        if (opts.bearerToken) headers['Authorization'] = 'Bearer ' + opts.bearerToken;

        fetch(apiUrl, {
          method: 'POST',
          headers: headers,
          body: JSON.stringify({
            envelopeId: opts.envelopeId,
            recipientId: opts.recipientId,
            returnUrl: window.location.origin,
          }),
        })
          .then(function (res) {
            if (!res.ok) {
              return res.json().then(function (err) {
                throw new Error(err.message || 'Failed to create signing session');
              });
            }
            return res.json();
          })
          .then(function (data) {
            if (data.url) {
              session._mount(container, data.url);
            } else {
              var embedUrl = opts.serverUrl.replace(/\/+$/, '') + '/embed/sign/' + data.token;
              session._mount(container, embedUrl);
            }
          })
          .catch(function (err) {
            (opts.onError || noop)({ reason: 'session_create_failed', message: err.message });
          });
      } else {
        throw new Error(
          '[AuthentiSign] Provide either {token} or {apiKey/bearerToken + envelopeId + recipientId}',
        );
      }

      return session;
    },
  };

  // Expose globally
  global.AuthentiSign = AuthentiSign;

  // Also support AMD/CommonJS
  if (typeof module === 'object' && module.exports) {
    module.exports = AuthentiSign;
  } else if (typeof define === 'function' && define.amd) {
    define(function () {
      return AuthentiSign;
    });
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
