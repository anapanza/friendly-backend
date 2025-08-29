// server/routes/test.js
const { Router } = require('express');
const { pool } = require('../data/database');
const { requireAuth } = require('../middleware/auth');
const router = Router();

// GET /api/test/questions - Obtener preguntas del test TDAH
router.get('/questions', async (req, res, next) => {
  try {
    // Obtener el assessment TDAH (asumiendo que es el primero o el que tiene "TDAH" en el nombre)
    const [assessments] = await pool.query(
      'SELECT id FROM assessments WHERE name LIKE "%TDAH%" ORDER BY id LIMIT 1'
    );
    
    if (!assessments.length) {
      return res.status(404).json({ error: 'Test TDAH no encontrado' });
    }
    
    const assessmentId = assessments[0].id;
    
    // Obtener preguntas con opciones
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
    `, [assessmentId]);
    
    res.json({
      testId: assessmentId,
      testName: 'Test TDAH',
      totalQuestions: questions.length,
      questions: questions
    });
  } catch (e) { next(e); }
});

// POST /api/test/submit - Enviar respuestas del test TDAH
router.post('/submit', requireAuth, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const {
      answers, // Array de { questionId, selectedOptionId }
      levelName
    } = req.body;

    const userId = req.user.id;
    if (!answers || !levelName) {
      return res.status(400).json({ error: 'answers y levelName son requeridos' });
    }

    // Obtener el assessment TDAH
    const [assessments] = await conn.query(
      'SELECT id FROM assessments WHERE name LIKE "%TDAH%" ORDER BY id LIMIT 1'
    );
    
    if (!assessments.length) {
      return res.status(404).json({ error: 'Test TDAH no encontrado' });
    }
    
    const assessmentId = assessments[0].id;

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
      levelId: levelId,
      levelName: levelName,
      message: 'Test completado exitosamente'
    });
  } catch (e) {
    await conn.rollback();
    next(e);
  } finally {
    conn.release();
  }
});

// GET /api/test/results - Obtener resultados del test TDAH
router.get('/results', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user.id;
    
    // Obtener el assessment TDAH
    const [assessments] = await pool.query(
      'SELECT id FROM assessments WHERE name LIKE "%TDAH%" ORDER BY id LIMIT 1'
    );
    
    if (!assessments.length) {
      return res.status(404).json({ error: 'Test TDAH no encontrado' });
    }
    
    const assessmentId = assessments[0].id;

    // Obtener todos los intentos del usuario para este test
    const [attempts] = await pool.query(`
      SELECT 
        ua.id,
        ua.attempt_no,
        ua.score,
        ua.total_correct,
        ua.total_questions,
        ua.level_id,
        l.name as level_name,
        ua.taken_at,
        ROUND((ua.total_correct / ua.total_questions) * 100, 2) as percentage
      FROM user_assessments ua
      JOIN levels l ON l.id = ua.level_id
      WHERE ua.user_id = ? AND ua.assessment_id = ?
      ORDER BY ua.attempt_no DESC, ua.taken_at DESC
    `, [userId, assessmentId]);

    // Obtener estadísticas generales
    const [stats] = await pool.query(`
      SELECT 
        COUNT(*) as total_attempts,
        AVG(score) as average_score,
        MAX(score) as best_score,
        MIN(score) as worst_score,
        AVG(total_correct) as average_correct,
        AVG(total_questions) as average_questions
      FROM user_assessments 
      WHERE user_id = ? AND assessment_id = ?
    `, [userId, assessmentId]);

    // Obtener el último intento para mostrar actividades asignadas
    let currentActivities = [];
    if (attempts.length > 0) {
      const lastAttempt = attempts[0];
      const [activities] = await pool.query(`
        SELECT 
          ua.id as user_activity_id,
          a.title,
          a.description,
          a.activity_type,
          a.estimated_minutes,
          a.points_reward,
          ua.status,
          ua.correct_count,
          ua.incorrect_count,
          ua.total_questions,
          ua.score_percentage
        FROM user_activities ua
        JOIN activities a ON a.id = ua.activity_id
        WHERE ua.user_assessment_id = ?
        ORDER BY ua.id
      `, [lastAttempt.id]);
      
      currentActivities = activities;
    }

    res.json({
      testId: assessmentId,
      testName: 'Test TDAH',
      attempts: attempts,
      statistics: stats[0],
      currentActivities: currentActivities,
      totalAttempts: attempts.length
    });
  } catch (e) { next(e); }
});

module.exports = router;
