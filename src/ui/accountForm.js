// HTML overlay forms for accounts: sign in, create account, forgot password,
// reset password. Real <input>s keep typing, autofill and password managers
// working; the game screen underneath pauses while a form is open.
import { G } from './widgets.js';

let root = null;
function close(input, done, result) {
  if (root) root.remove();
  root = null; G.modal = false; input.suspended = false; input.down.clear();
  const cv = document.getElementById('game'); if (cv) cv.focus();
  if (done) done(result);
}
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'text') e.textContent = v; else e.setAttribute(k, v); } kids.forEach((k) => k && e.append(k)); return e; };

// mode: 'signin' | 'signup' | 'forgot' | 'reset'
export function openAccountForm(mode, { profile, input, token = '', done } = {}) {
  if (root) root.remove();
  G.modal = true; input.suspended = true; input.down.clear();
  root = el('div', { id: 'qc-modal', role: 'dialog', 'aria-modal': 'true' });
  const form = el('form', { novalidate: '' });
  const msg = el('div', { class: 'msg', role: 'status', 'aria-live': 'polite' });
  const field = (label, name, type, auto, extra = {}) => { const id = 'qc-' + name; return [el('label', { for: id, text: label }), el('input', { id, name, type, autocomplete: auto, required: '', ...extra })]; };
  const link = (text, to) => { const a = el('a', { tabindex: '0', role: 'button', text }); const go = () => openAccountForm(to, { profile, input, done }); a.addEventListener('click', go); a.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }); return a; };
  const closeBtn = el('button', { type: 'button', class: 'close', 'aria-label': 'Close', text: '×' });
  closeBtn.addEventListener('click', () => close(input, done, null));
  const titles = { signin: ['Sign in', 'Your story progress, Quay Coins and fighters follow you to any device.'],
    signup: ['Create account', 'Save your story, coins and fighters to an account.'],
    forgot: ['Reset password', "Enter your account's email and we'll send a reset link."],
    reset: ['Choose a new password', 'Pick a new password for your account. You will be signed out everywhere else.'] };
  form.append(el('h2', { text: titles[mode][0] }), el('p', { text: titles[mode][1] }));
  if (mode === 'signup') form.append(...field('Player name', 'name', 'text', 'nickname', { maxlength: '16', minlength: '2' }));
  if (mode !== 'reset') form.append(...field('Email', 'email', 'email', 'email', { maxlength: '200' }));
  if (mode === 'signin') form.append(...field('Password', 'password', 'password', 'current-password'));
  if (mode === 'signup' || mode === 'reset') form.append(...field('Password (8+ characters)', 'password', 'password', 'new-password', { minlength: '8' }));
  const submit = el('button', { type: 'submit', text: { signin: 'Sign in', signup: 'Create account', forgot: 'Send reset link', reset: 'Save new password' }[mode] });
  form.append(submit, msg);
  const links = el('div', { class: 'links' });
  if (mode === 'signin') links.append(link('Create an account', 'signup'), link('Forgot password?', 'forgot'));
  else links.append(link('Back to sign in', 'signin'));
  form.append(links);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = (n) => (form.elements[n] ? form.elements[n].value.trim() : '');
    const pw = form.elements.password ? form.elements.password.value : '';
    msg.className = 'msg'; msg.textContent = 'Working…'; submit.disabled = true;
    try {
      if (mode === 'signin') await profile.login(v('email'), pw);
      if (mode === 'signup') await profile.signup(v('email'), v('name'), pw);
      if (mode === 'reset') await profile.resetPassword(token, pw);
      if (mode === 'forgot') { const r = await import('../net/api.js').then((m) => m.api.forgot(v('email'))); msg.className = 'msg ok'; msg.textContent = r.message; submit.disabled = false; return; }
      msg.className = 'msg ok'; msg.textContent = 'Done!';
      setTimeout(() => close(input, done, mode), 350);
    } catch (err) { msg.className = 'msg err'; msg.textContent = err.message || 'Something went wrong.'; submit.disabled = false; }
  });
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(input, done, null); e.stopPropagation(); });
  root.addEventListener('click', (e) => { if (e.target === root) close(input, done, null); });
  form.style.position = 'relative'; form.append(closeBtn);
  root.append(form);
  document.body.append(root);
  const first = form.querySelector('input'); if (first) first.focus();
}
export const accountFormOpen = () => !!root;
