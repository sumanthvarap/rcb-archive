'use strict';

(function () {
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var menu = document.getElementById('menu');
    var nav = document.getElementById('nav');
    if (menu && nav) {
      menu.addEventListener('click', function () {
        var open = nav.classList.toggle('open');
        menu.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }

    var form = document.getElementById('ask');
    if (!form) return;
    var input = document.getElementById('q');
    var out = document.getElementById('ask-out');
    var answerEl = document.getElementById('ask-answer');
    var modeEl = document.getElementById('ask-mode');
    var evEl = document.getElementById('ask-evidence');
    var btn = form.querySelector('button[type="submit"]');

    var chips = document.querySelectorAll('.chip');
    for (var i = 0; i < chips.length; i++) {
      chips[i].addEventListener('click', function () {
        input.value = this.getAttribute('data-q');
        if (form.requestSubmit) form.requestSubmit();
        else form.dispatchEvent(new Event('submit', { cancelable: true }));
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = (input.value || '').trim();
      if (!q) return;
      out.hidden = false;
      answerEl.classList.add('is-loading');
      answerEl.textContent = 'Reading the archive…';
      modeEl.textContent = '';
      evEl.innerHTML = '';
      btn.disabled = true;

      fetch('/ask?format=json&q=' + encodeURIComponent(q), { headers: { accept: 'application/json' } })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          answerEl.classList.remove('is-loading');
          answerEl.textContent = data.answer || 'No answer came back.';
          modeEl.textContent = data.mode === 'model'
            ? 'Written by a model from the computed figures'
            : 'Answered straight from the computed figures';
          if (data.evidence && data.evidence.length) {
            evEl.innerHTML = '<p class="ae-h">Where this comes from</p><ul>'
              + data.evidence.map(function (x) {
                return '<li><a href="' + escapeHtml(x.href) + '">' + escapeHtml(x.label) + '</a></li>';
              }).join('')
              + '</ul>';
          }
        })
        .catch(function () {
          answerEl.classList.remove('is-loading');
          answerEl.textContent = 'That did not come back. Try again.';
        })
        .then(function () { btn.disabled = false; });
    });
  });
})();
