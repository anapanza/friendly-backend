// public/js/views/dashboard.js
import { api } from '../api.js';
import { getUserId } from '../auth.js';

const tbody = document.getElementById('tbody-dashboard');
const selAttempts = document.getElementById('select-attempt');
const formUpdate = document.getElementById('form-update');

let currentUserId = null;

async function loadAttempts(userId) {
  const attempts = await api.get(`/api/assessments/attempts/${userId}`);
  if (selAttempts) {
    selAttempts.innerHTML = attempts.map(a =>
      `<option value="${a.attempt_no}">Intento ${a.attempt_no} (nivel ${a.level_id}, score ${a.raw_score ?? '-'})</option>`
    ).join('');
  }
}

async function loadDashboard(userId, attemptNo = null) {
  const url = attemptNo ? `/api/tasks/${userId}?attemptNo=${attemptNo}` : `/api/tasks/${userId}`;
  const rows = await api.get(url);
  if (tbody) {
    tbody.innerHTML = rows.map(r => `
      <tr data-id="${r.user_activity_id}">
        <td>${r.activity_title}</td>
        <td>${r.status}</td>
        <td>${r.correct_count}/${r.total_items}</td>
        <td>${(r.progress_ratio * 100).toFixed(0)}%</td>
        <td>
          <button class="btn-inc-correct">+Correcta</button>
          <button class="btn-inc-incorrect">+Incorrecta</button>
          <button class="btn-done">Marcar done</button>
        </td>
      </tr>`).join('');
  }
}

async function init() {
  currentUserId = getUserId() || Number(document.getElementById('userId')?.value || 0);
  if (!currentUserId) return;

  await loadAttempts(currentUserId);
  const attemptNo = selAttempts?.value || null;
  await loadDashboard(currentUserId, attemptNo);
}

// cambio de intento
if (selAttempts) {
  selAttempts.addEventListener('change', async () => {
    await loadDashboard(currentUserId, selAttempts.value);
  });
}

// acciones rápidas sobre filas
if (tbody) {
  tbody.addEventListener('click', async (e) => {
    const tr = e.target.closest('tr');
    if (!tr) return;
    const id = Number(tr.dataset.id);
    try {
      if (e.target.classList.contains('btn-inc-correct')) {
        // leer valores actuales de la fila
        const cells = tr.children;
        const parts = cells[2].textContent.split('/');
        const correct = Number(parts[0]) + 1;
        const total = Number(parts[1]);
        await api.patch(`/api/tasks/${id}`, { correct_count: correct });
      } else if (e.target.classList.contains('btn-inc-incorrect')) {
        const cells = tr.children;
        const incorrect = Number(tr.dataset.incorrect || 0) + 1; // fallback si no está a la vista
        await api.patch(`/api/tasks/${id}`, { incorrect_count: incorrect });
      } else if (e.target.classList.contains('btn-done')) {
        await api.patch(`/api/tasks/${id}`, { status: 'done' });
      }
      // refrescar tabla del intento actual
      await loadDashboard(currentUserId, selAttempts?.value || null);
    } catch (err) {
      alert('Error: ' + err.message);
    }
  });
}

// update manual desde formulario (opcional)
if (formUpdate) {
  formUpdate.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = Number(formUpdate.userActivityId.value);
    const payload = {};
    if (formUpdate.correct_count.value) payload.correct_count = Number(formUpdate.correct_count.value);
    if (formUpdate.incorrect_count.value) payload.incorrect_count = Number(formUpdate.incorrect_count.value);
    if (formUpdate.total_items.value) payload.total_items = Number(formUpdate.total_items.value);
    if (formUpdate.status.value) payload.status = formUpdate.status.value;
    try {
      await api.patch(`/api/tasks/${id}`, payload);
      await loadDashboard(currentUserId, selAttempts?.value || null);
    } catch (err) {
      alert('Error: ' + err.message);
    }
  });
}

window.addEventListener('DOMContentLoaded', init);
