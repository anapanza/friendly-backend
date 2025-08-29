// server/routes/assessment.js
const { Router } = require('express');
const { pool } = require('../data/database');
const { requireAuth } = require('../middleware/auth');
const router = Router();

// GET /api/assessments  (público)
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT id, name, description, total_questions FROM assessments ORDER BY id');
    res.json(rows);
  } catch (e) { next(e); }
});

// GET /api/assessments/:id/questions  (público)
router.get('/:id/questions', async (req, res, next) => {
  try {
    const { id } = req.params;
    const [questions] = await pool.query(`
      SELECT 
        aq.id,
        aq.question_text,
        aq.question_order,
        JSON_ARRAYAGG(
          JSON_OBJECT(
            'id', qo.id,
            'option_text', qo.option_text,
            'option_order', qo.option_order
          )
        ) as options
      FROM assessment_questions aq
      LEFT JOIN question_options qo ON aq.id = qo.question_id
      WHERE aq.assessment_id = ?
      GROUP BY aq.id
      ORDER BY aq.question_order
    `, [id]);
    
    res.json(questions);
  } catch (e) { next(e); }
});

// POST /api/assessments/submit  (PROTEGIDO)
router.post('/submit', requireAuth, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const {
      assessmentId,
      answers, // Array de { questionId, selectedOptionId }
      levelName
    } = req.body;

    const userId = req.user.id;
    if (!assessmentId || !answers || !levelName) {
      return res.status(400).json({ error: 'assessmentId, answers y levelName son requeridos' });
    }

    // Obtener el nivel
    const [lvl] = await conn.query('SELECT id FROM levels WHERE name=?', [levelName]);
    if (!lvl.length) return res.status(400).json({ error: 'levelName inválido' });
    const levelId = lvl[0].id;

    // Obtener el siguiente número de intento
    const [[{ nextAttempt }]] = await conn.query(
      'SELECT COALESCE(MAX(attempt_no),0)+1 AS nextAttempt FROM user_assessments WHERE user_id=? AND assessment_id=?',
      [userId, assessmentId]
    );

    await conn.beginTransaction();

    // Calcular puntuación (1-5) basada en las respuestas
    let totalCorrect = 0;
    let totalQuestions = answers.length;
    
    for (const answer of answers) {
      const [correctOption] = await conn.query(
        'SELECT id FROM question_options WHERE question_id=? AND is_correct=TRUE',
        [answer.questionId]
      );
      
      if (correctOption.length && correctOption[0].id === answer.selectedOptionId) {
        totalCorrect++;
      }
    }

    // Calcular score de 1-5 basado en el porcentaje de aciertos
    const percentage = totalQuestions > 0 ? (totalCorrect / totalQuestions) * 100 : 0;
    let score;
    if (percentage >= 80) score = 5;
    else if (percentage >= 60) score = 4;
    else if (percentage >= 40) score = 3;
    else if (percentage >= 20) score = 2;
    else score = 1;

    // Insertar el resultado del assessment
    const [insUA] = await conn.query(
      'INSERT INTO user_assessments (user_id, assessment_id, attempt_no, score, total_correct, total_questions, level_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [userId, assessmentId, nextAttempt, score, totalCorrect, totalQuestions, levelId]
    );

    // Insertar las respuestas específicas
    for (const answer of answers) {
      const [correctOption] = await conn.query(
        'SELECT id FROM question_options WHERE question_id=? AND is_correct=TRUE',
        [answer.questionId]
      );
      
      const isCorrect = correctOption.length && correctOption[0].id === answer.selectedOptionId;
      
      await conn.query(
        'INSERT INTO user_assessment_answers (user_assessment_id, question_id, selected_option_id, is_correct) VALUES (?, ?, ?, ?)',
        [insUA.insertId, answer.questionId, answer.selectedOptionId, isCorrect]
      );
    }

    // Asignar actividades basadas en el nivel
    const [activities] = await conn.query(
      'SELECT id FROM activities WHERE level_id = ?',
      [levelId]
    );

    for (const activity of activities) {
      const [activityQuestions] = await conn.query(
        'SELECT COUNT(*) as total FROM activity_questions WHERE activity_id = ?',
        [activity.id]
      );
      
      await conn.query(
        'INSERT INTO user_activities (user_id, user_assessment_id, activity_id, total_questions) VALUES (?, ?, ?, ?)',
        [userId, insUA.insertId, activity.id, activityQuestions[0].total]
      );
    }

    // Actualizar progreso del usuario
    await conn.query(`
      INSERT INTO user_progress (user_id, current_level_id, total_points, assessments_taken) 
      VALUES (?, ?, ?, 1)
      ON DUPLICATE KEY UPDATE 
        current_level_id = VALUES(current_level_id),
        total_points = total_points + VALUES(total_points),
        assessments_taken = assessments_taken + 1,
        updated_at = CURRENT_TIMESTAMP
    `, [userId, levelId, score * 10]);

    await conn.commit();
    res.status(201).json({ 
      userAssessmentId: insUA.insertId, 
      attempt: nextAttempt,
      score: score,
      totalCorrect: totalCorrect,
      totalQuestions: totalQuestions,
      levelId: levelId
    });
  } catch (e) {
    await conn.rollback();
    next(e);
  } finally {
    conn.release();
  }
});

// GET /api/assessments/attempts/me   (PROTEGIDO)
router.get('/attempts/me', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const [rows] = await pool.query(
      `SELECT 
        ua.id, 
        ua.assessment_id, 
        ua.attempt_no, 
        ua.score,
        ua.total_correct,
        ua.total_questions,
        ua.level_id,
        l.name as level_name,
        ua.taken_at
       FROM user_assessments ua
       JOIN levels l ON l.id = ua.level_id
       WHERE ua.user_id=?
       ORDER BY ua.attempt_no DESC, ua.id DESC`,
      [userId]
    );
    res.json(rows);
  } catch (e) { next(e); }
});

// GET /api/assessments/attempts/:userId   (para admin o debugging)
router.get('/attempts/:userId', requireAuth, async (req, res, next) => {
  try {
    const userId = req.params.userId;
    const [rows] = await pool.query(
      `SELECT 
        ua.id, 
        ua.assessment_id, 
        ua.attempt_no, 
        ua.score,
        ua.total_correct,
        ua.total_questions,
        ua.level_id,
        l.name as level_name,
        ua.taken_at
       FROM user_assessments ua
       JOIN levels l ON l.id = ua.level_id
       WHERE ua.user_id=?
       ORDER BY ua.attempt_no DESC, ua.id DESC`,
      [userId]
    );
    res.json(rows);
  } catch (e) { next(e); }
});

module.exports = router;

