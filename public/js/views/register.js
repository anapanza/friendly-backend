// public/js/views/register.js
import { api } from '../api.js';
import { saveUser } from '../auth.js';

const form = document.getElementById('form-register');
if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = {
      name: form.name.value.trim(),
      email: form.email.value.trim(),
      password: form.password.value
    };
    try {
      const user = await api.post('/api/users/register', body);
      saveUser(user);
      alert('Registro exitoso');
    } catch (err) {
      alert('Error: ' + err.message);
    }
  });
}
