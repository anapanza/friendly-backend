// public/js/views/learning.js
import { api } from '../api.js';
import { getUserId } from '../auth.js';

const selLevels = document.getElementById('levels');
const selAssess = document.getElementById('assessments');
const form = document.getElementById('form-assessment');

async function loadLevels() {
  const levels = await api.get('/api/levels');
  if (selLevels) {
    selLevels.innerHTML = levels.map(l => `<option value="${l.name}">${l.name}</option>`).join('');
  }
}

async function loadAssessments() {
  const rows = await api.get('/api/assessments');
  if (selAssess) {
    selAssess.innerHTML = rows.map(a => `<option value="${a.id}">${a.name}</option>`).join('');
  }
}

if (form) {
  window.addEventListener('DOMContentLoaded', async () => {
    await Promise.all([loadLevels(), loadAssessments()]);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const userId = getUserId() || Number(form.userId?.value || 0);
    if (!userId) return alert('No hay usuario (loguea o ingresa userId)');
    const body = {
      userId,
      assessmentId: Number(selAssess.value),
      rawScore: Number(form.rawScore.value || 0),
      levelName: selLevels.value,              // 'bajo' | 'medio' | 'alto'
      totalItemsPerActivity: Number(form.totalItems.value || 10)
    };
    try {
      const r = await api.post('/api/assessments/submit', body);
      alert(`Intento #${r.attempt} creado. userAssessmentId=${r.userAssessmentId}`);
    } catch (err) {
      alert('Error: ' + err.message);
    }
  });
}
