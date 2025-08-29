// server/routes/tasks.js
const { Router } = require('express');
const { pool } = require('../data/database');
const { requireAuth } = require('../middleware/auth');
const router = Router();

// GET /api/tasks/me?attemptNo=#    (PROTEGIDO)
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { attemptNo } = req.query;

    let uaId;
    if (attemptNo) {
      const [ua] = await pool.query(
        'SELECT id FROM user_assessments WHERE user_id=? AND attempt_no=? ORDER BY id DESC LIMIT 1',
        [userId, attemptNo]
      );
      if (!ua.length) return res.json([]);
      uaId = ua[0].id;
    } else {
      const [ua] = await pool.query(
        'SELECT id FROM user_assessments WHERE user_id=? ORDER BY attempt_no DESC, id DESC LIMIT 1',
        [userId]
      );
      if (!ua.length) return res.json([]);
      uaId = ua[0].id;
    }

    const [rows] = await pool.query(
      `SELECT 
        ua.id AS user_activity_id,
        a.title AS activity_title,
        a.description,
        a.activity_type,
        a.estimated_minutes,
        a.points_reward,
        ua.status,
        ua.correct_count,
        ua.incorrect_count,
        ua.total_questions,
        ua.score_percentage,
        ua.started_at,
        ua.completed_at,
        CASE WHEN ua.total_questions = 0 THEN 0
             ELSE ROUND(ua.correct_count / ua.total_questions, 4)
        END AS progress_ratio
       FROM user_activities ua
       JOIN activities a ON a.id = ua.activity_id
       WHERE ua.user_assessment_id = ?
       ORDER BY ua.id`,
      [uaId]
    );
    res.json(rows);
  } catch (e) { next(e); }
});

// GET /api/tasks/:userId?attemptNo=#    (para admin o debugging)
router.get('/:userId', requireAuth, async (req, res, next) => {
  try {
    const userId = req.params.userId;
    const { attemptNo } = req.query;

    let uaId;
    if (attemptNo) {
      const [ua] = await pool.query(
        'SELECT id FROM user_assessments WHERE user_id=? AND attempt_no=? ORDER BY id DESC LIMIT 1',
        [userId, attemptNo]
      );
      if (!ua.length) return res.json([]);
      uaId = ua[0].id;
    } else {
      const [ua] = await pool.query(
        'SELECT id FROM user_assessments WHERE user_id=? ORDER BY attempt_no DESC, id DESC LIMIT 1',
        [userId]
      );
      if (!ua.length) return res.json([]);
      uaId = ua[0].id;
    }

    const [rows] = await pool.query(
      `SELECT 
        ua.id AS user_activity_id,
        a.title AS activity_title,
        a.description,
        a.activity_type,
        a.estimated_minutes,
        a.points_reward,
        ua.status,
        ua.correct_count,
        ua.incorrect_count,
        ua.total_questions,
        ua.score_percentage,
        ua.started_at,
        ua.completed_at,
        CASE WHEN ua.total_questions = 0 THEN 0
             ELSE ROUND(ua.correct_count / ua.total_questions, 4)
        END AS progress_ratio
       FROM user_activities ua
       JOIN activities a ON a.id = ua.activity_id
       WHERE ua.user_assessment_id = ?
       ORDER BY ua.id`,
      [uaId]
    );
    res.json(rows);
  } catch (e) { next(e); }
});

// GET /api/tasks/activity/:activityId/questions  (PROTEGIDO)
router.get('/activity/:activityId/questions', requireAuth, async (req, res, next) => {
  try {
    const { activityId } = req.params;
    const [questions] = await pool.query(`
      SELECT 
        aq.id,
        aq.question_text,
        aq.question_order,
        aq.points_per_question,
        JSON_ARRAYAGG(
          JSON_OBJECT(
            'id', ao.id,
            'option_text', ao.option_text,
            'option_order', ao.option_order
          )
        ) as options
      FROM activity_questions aq
      LEFT JOIN activity_options ao ON aq.id = ao.activity_question_id
      WHERE aq.activity_id = ?
      GROUP BY aq.id
      ORDER BY aq.question_order
    `, [activityId]);
    
    res.json(questions);
  } catch (e) { next(e); }
});

// POST /api/tasks/activity/:activityId/start  (PROTEGIDO)
router.post('/activity/:activityId/start', requireAuth, async (req, res, next) => {
  try {
    const { activityId } = req.params;
    const userId = req.user.id;

    // Verificar que la actividad pertenece al usuario
    const [userActivity] = await pool.query(
      'SELECT id FROM user_activities WHERE user_id=? AND activity_id=? AND status="pending" LIMIT 1',
      [userId, activityId]
    );

    if (!userActivity.length) {
      return res.status(404).json({ error: 'Actividad no encontrada o ya iniciada' });
    }

    await pool.query(
      'UPDATE user_activities SET status="in_progress", started_at=CURRENT_TIMESTAMP WHERE id=?',
      [userActivity[0].id]
    );

    res.json({ started: true, userActivityId: userActivity[0].id });
  } catch (e) { next(e); }
});

// POST /api/tasks/activity/:activityId/submit  (PROTEGIDO)
router.post('/activity/:activityId/submit', requireAuth, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const { activityId } = req.params;
    const { answers } = req.body; // Array de { questionId, selectedOptionId }
    const userId = req.user.id;

    if (!answers || !Array.isArray(answers)) {
      return res.status(400).json({ error: 'answers es requerido y debe ser un array' });
    }

    // Verificar que la actividad pertenece al usuario y está en progreso
    const [userActivity] = await conn.query(
      'SELECT id, total_questions FROM user_activities WHERE user_id=? AND activity_id=? AND status="in_progress" LIMIT 1',
      [userId, activityId]
    );

    if (!userActivity.length) {
      return res.status(404).json({ error: 'Actividad no encontrada o no iniciada' });
    }

    await conn.beginTransaction();

    let correctCount = 0;
    let incorrectCount = 0;

    // Procesar cada respuesta
    for (const answer of answers) {
      const [correctOption] = await conn.query(
        'SELECT id FROM activity_options WHERE activity_question_id=? AND is_correct=TRUE',
        [answer.questionId]
      );
      
      const isCorrect = correctOption.length && correctOption[0].id === answer.selectedOptionId;
      
      if (isCorrect) {
        correctCount++;
      } else {
        incorrectCount++;
      }

      // Guardar la respuesta del usuario
      await conn.query(
        'INSERT INTO user_activity_answers (user_activity_id, activity_question_id, selected_option_id, is_correct) VALUES (?, ?, ?, ?)',
        [userActivity[0].id, answer.questionId, answer.selectedOptionId, isCorrect]
      );
    }

    // Calcular porcentaje de aciertos
    const totalQuestions = userActivity[0].total_questions;
    const scorePercentage = totalQuestions > 0 ? (correctCount / totalQuestions) * 100 : 0;
    
    // Determinar si pasó (60% o más)
    const status = scorePercentage >= 60 ? 'completed' : 'failed';

    // Actualizar la actividad del usuario
    await conn.query(
      `UPDATE user_activities 
       SET status=?, correct_count=?, incorrect_count=?, score_percentage=?, completed_at=CURRENT_TIMESTAMP 
       WHERE id=?`,
      [status, correctCount, incorrectCount, scorePercentage, userActivity[0].id]
    );

    // Actualizar progreso del usuario si completó exitosamente
    if (status === 'completed') {
      const [activity] = await conn.query(
        'SELECT points_reward FROM activities WHERE id=?',
        [activityId]
      );
      
      if (activity.length) {
        await conn.query(`
          UPDATE user_progress 
          SET total_points = total_points + ?, 
              activities_completed = activities_completed + 1,
              last_activity_at = CURRENT_TIMESTAMP,
              updated_at = CURRENT_TIMESTAMP
          WHERE user_id = ?
        `, [activity[0].points_reward, userId]);
      }
    }

    await conn.commit();
    res.json({ 
      completed: true, 
      status: status,
      correctCount: correctCount,
      incorrectCount: incorrectCount,
      scorePercentage: scorePercentage,
      totalQuestions: totalQuestions
    });
  } catch (e) {
    await conn.rollback();
    next(e);
  } finally {
    conn.release();
  }
});

// PATCH /api/tasks/:id   (PROTEGIDO y con ownership check)
router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, correct_count, incorrect_count, total_questions } = req.body;

    // validar que la tarea pertenezca al usuario del token
    const [own] = await pool.query(
      'SELECT 1 FROM user_activities WHERE id=? AND user_id=? LIMIT 1',
      [id, req.user.id]
    );
    if (!own.length) return res.status(403).json({ error: 'Forbidden' });

    const fields = [];
    const values = [];
    if (status) { fields.push('status=?'); values.push(status); }
    if (Number.isInteger(correct_count)) { fields.push('correct_count=?'); values.push(correct_count); }
    if (Number.isInteger(incorrect_count)) { fields.push('incorrect_count=?'); values.push(incorrect_count); }
    if (Number.isInteger(total_questions)) { fields.push('total_questions=?'); values.push(total_questions); }
    if (!fields.length) return res.status(400).json({ error: 'Nada para actualizar' });

    values.push(id);
    await pool.query(`UPDATE user_activities SET ${fields.join(', ')} WHERE id=?`, values);
    res.json({ updated: true });
  } catch (e) { next(e); }
});

module.exports = router;

