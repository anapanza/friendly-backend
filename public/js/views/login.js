// public/js/views/login.js
import { api } from '../api.js';
import { saveUser } from '../auth.js';

const form = document.getElementById('form-login');
if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = {
      email: form.email.value.trim(),
      password: form.password.value
    };
    try {
      const user = await api.post('/api/users/login', body);
      saveUser(user);
      alert('Login ok');
    } catch (err) {
      alert('Error: ' + err.message);
    }
  });
}
