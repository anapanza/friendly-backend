// server/routes/activity.js
const { Router } = require('express');
const { pool } = require('../data/database');
const { requireAuth } = require('../middleware/auth');
const router = Router();

// GET /api/activities  (público)
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        a.id,
        a.title,
        a.description,
        a.activity_type,
        a.estimated_minutes,
        a.points_reward,
        l.name as level_name,
        l.id as level_id,
        (SELECT COUNT(*) FROM activity_questions WHERE activity_id = a.id) as question_count
      FROM activities a
      JOIN levels l ON l.id = a.level_id
      ORDER BY l.id, a.id
    `);
    res.json(rows);
  } catch (e) { next(e); }
});

// GET /api/activities/:id  (público)
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const [activities] = await pool.query(`
      SELECT 
        a.id,
        a.title,
        a.description,
        a.activity_type,
        a.estimated_minutes,
        a.points_reward,
        l.name as level_name,
        l.id as level_id,
        a.created_at
      FROM activities a
      JOIN levels l ON l.id = a.level_id
      WHERE a.id = ?
    `, [id]);
    
    if (!activities.length) {
      return res.status(404).json({ error: 'Actividad no encontrada' });
    }
    
    res.json(activities[0]);
  } catch (e) { next(e); }
});

// GET /api/activities/level/:levelId  (público)
router.get('/level/:levelId', async (req, res, next) => {
  try {
    const { levelId } = req.params;
    const [rows] = await pool.query(`
      SELECT 
        a.id,
        a.title,
        a.description,
        a.activity_type,
        a.estimated_minutes,
        a.points_reward,
        (SELECT COUNT(*) FROM activity_questions WHERE activity_id = a.id) as question_count
      FROM activities a
      WHERE a.level_id = ?
      ORDER BY a.id
    `, [levelId]);
    res.json(rows);
  } catch (e) { next(e); }
});

// POST /api/activities  (ADMIN - crear nueva actividad)
router.post('/', requireAuth, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const {
      title,
      description,
      levelId,
      activityType = 'multiple_choice',
      estimatedMinutes = 15,
      pointsReward = 10,
      questions = [] // Array de { questionText, pointsPerQuestion, options: [{ optionText, isCorrect }] }
    } = req.body;

    if (!title || !levelId) {
      return res.status(400).json({ error: 'title y levelId son requeridos' });
    }

    await conn.beginTransaction();

    // Crear la actividad
    const [activityResult] = await conn.query(
      'INSERT INTO activities (title, description, level_id, activity_type, estimated_minutes, points_reward) VALUES (?, ?, ?, ?, ?, ?)',
      [title, description, levelId, activityType, estimatedMinutes, pointsReward]
    );

    const activityId = activityResult.insertId;

    // Crear las preguntas y opciones
    for (let i = 0; i < questions.length; i++) {
      const question = questions[i];
      
      const [questionResult] = await conn.query(
        'INSERT INTO activity_questions (activity_id, question_text, question_order, points_per_question) VALUES (?, ?, ?, ?)',
        [activityId, question.questionText, i + 1, question.pointsPerQuestion || 1]
      );

      const questionId = questionResult.insertId;

      // Crear las opciones para esta pregunta
      for (let j = 0; j < question.options.length; j++) {
        const option = question.options[j];
        await conn.query(
          'INSERT INTO activity_options (activity_question_id, option_text, is_correct, option_order) VALUES (?, ?, ?, ?)',
          [questionId, option.optionText, option.isCorrect || false, j + 1]
        );
      }
    }

    await conn.commit();
    res.status(201).json({ 
      id: activityId, 
      title, 
      message: 'Actividad creada exitosamente',
      questionsCreated: questions.length
    });
  } catch (e) {
    await conn.rollback();
    next(e);
  } finally {
    conn.release();
  }
});

// PUT /api/activities/:id  (ADMIN - actualizar actividad)
router.put('/:id', requireAuth, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const { id } = req.params;
    const {
      title,
      description,
      levelId,
      activityType,
      estimatedMinutes,
      pointsReward,
      questions = [] // Array completo de preguntas (reemplaza todas las existentes)
    } = req.body;

    if (!title || !levelId) {
      return res.status(400).json({ error: 'title y levelId son requeridos' });
    }

    await conn.beginTransaction();

    // Actualizar la actividad
    await conn.query(
      'UPDATE activities SET title=?, description=?, level_id=?, activity_type=?, estimated_minutes=?, points_reward=? WHERE id=?',
      [title, description, levelId, activityType, estimatedMinutes, pointsReward, id]
    );

    // Eliminar preguntas y opciones existentes
    await conn.query('DELETE FROM activity_options WHERE activity_question_id IN (SELECT id FROM activity_questions WHERE activity_id=?)', [id]);
    await conn.query('DELETE FROM activity_questions WHERE activity_id=?', [id]);

    // Crear las nuevas preguntas y opciones
    for (let i = 0; i < questions.length; i++) {
      const question = questions[i];
      
      const [questionResult] = await conn.query(
        'INSERT INTO activity_questions (activity_id, question_text, question_order, points_per_question) VALUES (?, ?, ?, ?)',
        [id, question.questionText, i + 1, question.pointsPerQuestion || 1]
      );

      const questionId = questionResult.insertId;

      // Crear las opciones para esta pregunta
      for (let j = 0; j < question.options.length; j++) {
        const option = question.options[j];
        await conn.query(
          'INSERT INTO activity_options (activity_question_id, option_text, is_correct, option_order) VALUES (?, ?, ?, ?)',
          [questionId, option.optionText, option.isCorrect || false, j + 1]
        );
      }
    }

    await conn.commit();
    res.json({ 
      id: parseInt(id), 
      title, 
      message: 'Actividad actualizada exitosamente',
      questionsUpdated: questions.length
    });
  } catch (e) {
    await conn.rollback();
    next(e);
  } finally {
    conn.release();
  }
});

// DELETE /api/activities/:id  (ADMIN - eliminar actividad)
router.delete('/:id', requireAuth, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const { id } = req.params;

    await conn.beginTransaction();

    // Verificar si hay usuarios con esta actividad asignada
    const [userActivities] = await conn.query(
      'SELECT COUNT(*) as count FROM user_activities WHERE activity_id=?',
      [id]
    );

    if (userActivities[0].count > 0) {
      return res.status(400).json({ 
        error: 'No se puede eliminar la actividad porque hay usuarios que la tienen asignada' 
      });
    }

    // Eliminar opciones y preguntas
    await conn.query('DELETE FROM activity_options WHERE activity_question_id IN (SELECT id FROM activity_questions WHERE activity_id=?)', [id]);
    await conn.query('DELETE FROM activity_questions WHERE activity_id=?', [id]);
    
    // Eliminar la actividad
    await conn.query('DELETE FROM activities WHERE id=?', [id]);

    await conn.commit();
    res.json({ message: 'Actividad eliminada exitosamente' });
  } catch (e) {
    await conn.rollback();
    next(e);
  } finally {
    conn.release();
  }
});

// POST /api/activities/:id/assign  (ADMIN - asignar actividad a usuarios)
router.post('/:id/assign', requireAuth, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const { id: activityId } = req.params;
    const { userIds, userAssessmentId } = req.body; // userAssessmentId es opcional

    if (!userIds || !Array.isArray(userIds)) {
      return res.status(400).json({ error: 'userIds es requerido y debe ser un array' });
    }

    await conn.beginTransaction();

    // Obtener el número total de preguntas de la actividad
    const [questionCount] = await conn.query(
      'SELECT COUNT(*) as total FROM activity_questions WHERE activity_id = ?',
      [activityId]
    );

    const totalQuestions = questionCount[0].total;

    // Asignar la actividad a cada usuario
    for (const userId of userIds) {
      // Si se proporciona userAssessmentId, usarlo; si no, obtener el último assessment del usuario
      let assessmentId = userAssessmentId;
      
      if (!assessmentId) {
        const [lastAssessment] = await conn.query(
          'SELECT id FROM user_assessments WHERE user_id=? ORDER BY attempt_no DESC, id DESC LIMIT 1',
          [userId]
        );
        
        if (lastAssessment.length) {
          assessmentId = lastAssessment[0].id;
        } else {
          continue; // Saltar este usuario si no tiene assessments
        }
      }

      // Verificar si ya existe la asignación
      const [existing] = await conn.query(
        'SELECT id FROM user_activities WHERE user_id=? AND user_assessment_id=? AND activity_id=?',
        [userId, assessmentId, activityId]
      );

      if (!existing.length) {
        await conn.query(
          'INSERT INTO user_activities (user_id, user_assessment_id, activity_id, total_questions) VALUES (?, ?, ?, ?)',
          [userId, assessmentId, activityId, totalQuestions]
        );
      }
    }

    await conn.commit();
    res.json({ 
      message: `Actividad asignada a ${userIds.length} usuarios`,
      activityId: parseInt(activityId),
      usersAssigned: userIds.length
    });
  } catch (e) {
    await conn.rollback();
    next(e);
  } finally {
    conn.release();
  }
});

module.exports = router;
