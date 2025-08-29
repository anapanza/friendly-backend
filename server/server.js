require('dotenv').config();
const path = require('path');
const express = require('express');

const usersRoutes       = require('./routes/users');        // users.js
const levelsRoutes      = require('./routes/levels');       // levels.js
const activitiesRoutes  = require('./routes/activity');     // activity.js
const assessmentsRoutes = require('./routes/assessment');   // assessment.js
const tasksRoutes       = require('./routes/tasks');        // tasks.js
const testRoutes        = require('./routes/test');         // test.js
const modulesRoutes     = require('./routes/modules');      // modules.js
const adminRoutes       = require('./routes/admin');        // admin.js

const app = express();
app.use(express.json());

// healthcheck (para probar rápido en Postman)
app.get('/api/health', (req, res) => res.json({ ok: true }));

app.use('/api/users', usersRoutes);
app.use('/api/levels', levelsRoutes);
app.use('/api/activities', activitiesRoutes);
app.use('/api/assessments', assessmentsRoutes);
app.use('/api/tasks', tasksRoutes);
app.use('/api/test', testRoutes);
app.use('/api/modules', modulesRoutes);
app.use('/api/admin', adminRoutes);

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API on http://localhost:${PORT}`));
